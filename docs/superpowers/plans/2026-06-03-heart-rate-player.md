# Heart Rate Player Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static HTML player that loads `serial_monitor_*.txt` data and replays the existing `value1_value2` waveform chart with timestamp-aware playback controls.

**Architecture:** Add a separate `heart_rate_player/` folder. Keep parsing, playback timing, and hover lookup in `player_core.js` so they can be tested with Node, then keep canvas drawing and DOM behavior in `heart_rate_player.html`. Reuse `heart_rate_recorder/recorder_core.js` in the browser for BPM detection and existing serial value parsing behavior.

**Tech Stack:** Static HTML, plain JavaScript, Canvas 2D, Node `assert` tests, optional local Node HTTP server for preview.

---

## File Structure

- Create `heart_rate_player/player_core.test.js`
  - Node tests for parsing serial monitor lines, playback delays, speed mapping, visible-window lookup, and hover nearest-sample behavior.
- Create `heart_rate_player/player_core.js`
  - Browser/Node-compatible helper module exposed as `PlayerCore`.
- Create `heart_rate_player/heart_rate_player.html`
  - Static single-page app with file picker, URL `?data=...` loading, waveform canvas, timestamp display, BPM display, and playback controls.
- Create `heart_rate_player/server.js`
  - Local static server that serves the repository root so `heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt` works during preview.
- Modify `README.md`
  - Add a short section showing how to run and deploy the player.

## Task 1: Core Tests

**Files:**
- Create: `heart_rate_player/player_core.test.js`

- [ ] **Step 1: Write the failing test**

Create `heart_rate_player/player_core.test.js` with:

```javascript
const assert = require("assert");
const {
  buildPlaybackDelay,
  findNearestVisibleSample,
  formatMinuteLabel,
  getVisibleWindow,
  parseSerialMonitorLine,
  parseSerialMonitorText,
} = require("./player_core");

{
  const sample = parseSerialMonitorLine("2026-06-03T15:03:01.004+09:00 value1_value2:-9", 0);
  assert.strictEqual(sample.index, 0);
  assert.strictEqual(sample.timestampText, "2026-06-03T15:03:01.004+09:00");
  assert.strictEqual(sample.timestampMs, Date.parse("2026-06-03T15:03:01.004+09:00"));
  assert.strictEqual(sample.value, -9);
}

assert.strictEqual(parseSerialMonitorLine("bad line", 0), null);
assert.strictEqual(parseSerialMonitorLine("2026-06-03T15:03:01.004+09:00 value1_value2:nope", 1), null);

{
  const samples = parseSerialMonitorText(
    [
      "2026-06-03T15:03:01.004+09:00 value1_value2:-9",
      "bad line",
      "2026-06-03T15:03:01.026+09:00 value1_value2:-8",
      "value1_value2:5",
    ].join("\n")
  );

  assert.strictEqual(samples.length, 3);
  assert.strictEqual(samples[0].index, 0);
  assert.strictEqual(samples[1].index, 1);
  assert.strictEqual(samples[2].index, 2);
  assert.strictEqual(samples[1].value, -8);
  assert.strictEqual(samples[2].value, 5);
  assert.strictEqual(samples[2].timestampMs, samples[1].timestampMs + 20);
}

{
  const samples = parseSerialMonitorText(
    [
      "2026-06-03T15:03:01.000+09:00 value1_value2:1",
      "2026-06-03T15:03:01.020+09:00 value1_value2:2",
    ].join("\n")
  );

  assert.strictEqual(buildPlaybackDelay(samples, 0, 1), 20);
  assert.strictEqual(buildPlaybackDelay(samples, 0, 5), 4);
  assert.strictEqual(buildPlaybackDelay(samples, 0, 0.5), 40);
  assert.strictEqual(buildPlaybackDelay(samples, 1, 1), 20);
}

{
  const timestampMs = Date.parse("2026-06-03T15:03:01.004+09:00");
  assert.strictEqual(formatMinuteLabel(timestampMs), "15:03");
  assert.strictEqual(formatMinuteLabel(Number.NaN), "--:--");
}

{
  const samples = Array.from({ length: 8 }, (_, index) => ({ index, value: index, timestampMs: index * 20 }));
  assert.deepStrictEqual(getVisibleWindow(samples, 2, 5).map((sample) => sample.index), [0, 1, 2]);
  assert.deepStrictEqual(getVisibleWindow(samples, 7, 5).map((sample) => sample.index), [3, 4, 5, 6, 7]);
}

{
  const visible = [
    { index: 10, value: 1, timestampMs: 100 },
    { index: 11, value: 2, timestampMs: 120 },
    { index: 12, value: 3, timestampMs: 140 },
  ];

  assert.strictEqual(findNearestVisibleSample(visible, 0, 100, 3).index, 10);
  assert.strictEqual(findNearestVisibleSample(visible, 0, 100, 51).index, 11);
  assert.strictEqual(findNearestVisibleSample(visible, 0, 100, 99).index, 12);
  assert.strictEqual(findNearestVisibleSample([], 0, 100, 50), null);
}

console.log("player core tests passed");
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
node heart_rate_player/player_core.test.js
```

Expected: failure because `./player_core` does not exist yet.

## Task 2: Core Implementation

**Files:**
- Create: `heart_rate_player/player_core.js`

- [ ] **Step 1: Implement the helper module**

Create `heart_rate_player/player_core.js` with:

```javascript
(function attachPlayerCore(root) {
  "use strict";

  const DEFAULT_SAMPLE_INTERVAL_MS = 20;
  const MIN_PLAYBACK_DELAY_MS = 1;

  function parseNumericValue(valueText) {
    const value = Number.parseFloat(String(valueText).trim());
    return Number.isFinite(value) ? value : Number.NaN;
  }

  function parseSerialMonitorLine(line, outputIndex, fallbackTimestampMs) {
    if (typeof line !== "string") {
      return null;
    }

    const marker = "value1_value2:";
    const markerIndex = line.indexOf(marker);
    if (markerIndex < 0) {
      return null;
    }

    const value = parseNumericValue(line.slice(markerIndex + marker.length));
    if (!Number.isFinite(value)) {
      return null;
    }

    const prefix = line.slice(0, markerIndex).trim();
    const timestampText = prefix.split(/\s+/)[0] || "";
    const parsedTimestampMs = timestampText ? Date.parse(timestampText) : Number.NaN;
    const timestampMs = Number.isFinite(parsedTimestampMs) ? parsedTimestampMs : fallbackTimestampMs;

    return {
      index: outputIndex,
      timestampMs,
      timestampText: Number.isFinite(parsedTimestampMs) ? timestampText : "",
      value,
    };
  }

  function parseSerialMonitorText(text, fallbackIntervalMs) {
    const intervalMs = Number.isFinite(fallbackIntervalMs) ? fallbackIntervalMs : DEFAULT_SAMPLE_INTERVAL_MS;
    const samples = [];
    let lastTimestampMs = 0;
    let hasTimestamp = false;

    String(text)
      .split(/\r?\n/)
      .forEach((line) => {
        const fallbackTimestampMs = hasTimestamp ? lastTimestampMs + intervalMs : samples.length * intervalMs;
        const sample = parseSerialMonitorLine(line, samples.length, fallbackTimestampMs);

        if (!sample) {
          return;
        }

        if (Number.isFinite(sample.timestampMs)) {
          lastTimestampMs = sample.timestampMs;
          hasTimestamp = true;
        }

        samples.push(sample);
      });

    return samples;
  }

  function buildPlaybackDelay(samples, currentIndex, speed) {
    const playbackSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;
    const current = samples[currentIndex];
    const next = samples[currentIndex + 1];
    let sourceDelay = DEFAULT_SAMPLE_INTERVAL_MS;

    if (current && next) {
      const timestampGap = next.timestampMs - current.timestampMs;
      if (Number.isFinite(timestampGap) && timestampGap > 0) {
        sourceDelay = timestampGap;
      }
    }

    return Math.max(MIN_PLAYBACK_DELAY_MS, Math.round(sourceDelay / playbackSpeed));
  }

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function formatMinuteLabel(timestampMs) {
    if (!Number.isFinite(timestampMs)) {
      return "--:--";
    }

    const date = new Date(timestampMs);
    return pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function getVisibleWindow(samples, currentIndex, limit) {
    const visibleLimit = Math.max(1, Math.floor(limit));
    const end = Math.min(samples.length, currentIndex + 1);
    const start = Math.max(0, end - visibleLimit);
    return samples.slice(start, end);
  }

  function findNearestVisibleSample(visibleSamples, plotLeft, plotRight, pointerX) {
    if (!visibleSamples.length) {
      return null;
    }

    if (visibleSamples.length === 1 || plotRight <= plotLeft) {
      return visibleSamples[0];
    }

    const ratio = Math.max(0, Math.min(1, (pointerX - plotLeft) / (plotRight - plotLeft)));
    const nearestIndex = Math.round(ratio * (visibleSamples.length - 1));
    return visibleSamples[nearestIndex] || null;
  }

  const api = {
    DEFAULT_SAMPLE_INTERVAL_MS,
    buildPlaybackDelay,
    findNearestVisibleSample,
    formatMinuteLabel,
    getVisibleWindow,
    parseSerialMonitorLine,
    parseSerialMonitorText,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  root.PlayerCore = api;
})(typeof window !== "undefined" ? window : globalThis);
```

- [ ] **Step 2: Run the test to verify it passes**

Run:

```powershell
node heart_rate_player/player_core.test.js
```

Expected: `player core tests passed`.

## Task 3: Static Player UI

**Files:**
- Create: `heart_rate_player/heart_rate_player.html`

- [ ] **Step 1: Create the page shell**

Create a full HTML document with:

- `<script src="../heart_rate_recorder/recorder_core.js"></script>`
- `<script src="player_core.js"></script>`
- Buttons with IDs: `loadButton`, `restartButton`, `pauseButton`, speed buttons with `data-speed`.
- File input ID: `loadFileInput`, accepting `.txt,text/plain`.
- Text elements with IDs: `status`, `currentTimestamp`, `currentBpm`, `sampleCount`, `loadedFile`, `speedLabel`, `scaleLabel`, `hoverDetail`.
- Canvas ID: `chart`.

- [ ] **Step 2: Add playback state and loading behavior**

In the page script, define:

```javascript
const VISIBLE_SAMPLE_LIMIT = 50;
const SPEEDS = [0.25, 0.5, 1, 5, 10];

let detector = new RecorderCore.HeartRateDetector();
let samples = [];
let currentIndex = -1;
let speed = 1;
let playing = false;
let playbackTimer = null;
let hoverSample = null;
```

Wire file loading so file picker and `?data=...` both call `startFromText(text, label)`.

- [ ] **Step 3: Add playback controls**

Implement:

- `play()`: schedules the next sample using `PlayerCore.buildPlaybackDelay(samples, currentIndex, speed)`.
- `pause()`: clears the timer, keeps the current chart visible, and enables hover detail.
- `restart()`: resets index, detector, hover state, and starts from the beginning.
- `setSpeed(nextSpeed)`: updates speed and active button state without resetting playback.

- [ ] **Step 4: Add chart rendering**

Use the existing recorder chart behavior:

- White canvas background.
- Plot margins: left `56`, top `24`, right `20`, bottom `34`, multiplied by `devicePixelRatio`.
- `nicePlotScale()` with minimum span `60` and step `10`.
- Light grid `#e3e9e9`.
- Waveform line `#0076bd`.
- X-axis labels based on `PlayerCore.formatMinuteLabel(sample.timestampMs)`, not sample numbers.

- [ ] **Step 5: Add paused hover detail**

On `mousemove`, only when `playing === false`, compute the nearest visible sample with `PlayerCore.findNearestVisibleSample()`. Draw a vertical guide and show full timestamp/value/index in `hoverDetail`.

- [ ] **Step 6: Run existing and new tests**

Run:

```powershell
node heart_rate_recorder/recorder_core.test.js
node heart_rate_player/player_core.test.js
```

Expected:

- `recorder core tests passed`
- `player core tests passed`

## Task 4: Local Preview Server

**Files:**
- Create: `heart_rate_player/server.js`

- [ ] **Step 1: Create the server**

Create a Node server modeled after the recorder server, but use the repository root as the static root:

```javascript
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const port = 8766;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((request, response) => {
  const requestPath = request.url === "/" ? "/heart_rate_player/heart_rate_player.html" : request.url;
  const filePath = path.join(root, decodeURIComponent(requestPath.split("?")[0]));
  const normalized = path.normalize(filePath);

  if (!normalized.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(normalized, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(normalized)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(data);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Heart rate player: http://127.0.0.1:${port}/`);
});
```

- [ ] **Step 2: Start the server**

Run:

```powershell
node heart_rate_player/server.js
```

Expected: `Heart rate player: http://127.0.0.1:8766/`.

## Task 5: Browser Verification

**Files:**
- Read: `heart_rate_player/heart_rate_player.html`
- Read: `serial_monitor_20260603_150257.txt`

- [ ] **Step 1: Open the sample data URL**

Use the in-app browser for:

```text
http://127.0.0.1:8766/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt
```

- [ ] **Step 2: Verify loaded state**

Confirm:

- Status shows the data file loaded.
- Sample count is greater than `0`.
- Chart line is visible.
- Current timestamp updates while playing.

- [ ] **Step 3: Verify controls**

Click:

- `x5`, then confirm the active speed label changes.
- Pause, then confirm the chart freezes.
- Move over the chart, then confirm hover detail shows full timestamp and value.
- Resume, then confirm playback continues.
- Restart, then confirm timestamp and chart reset near the first sample.

## Task 6: README Update

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add player usage notes**

Append a short section:

```markdown
## HTML Heart Rate Player

`heart_rate_player/heart_rate_player.html` replays saved `serial_monitor_*.txt` files as a waveform-only chart.

Local preview:

```text
node heart_rate_player/server.js
http://127.0.0.1:8766/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt
```

For GitHub Pages, commit the player folder and the desired `serial_monitor_*.txt` files, then pass the text file path with the `data` query parameter.
```

- [ ] **Step 2: Run tests again**

Run:

```powershell
node heart_rate_recorder/recorder_core.test.js
node heart_rate_player/player_core.test.js
```

Expected:

- `recorder core tests passed`
- `player core tests passed`

## Self-Review

- Spec coverage: The plan covers static player folder creation, `serial_monitor_*.txt` loading, timestamp-aware playback, speed controls, pause/resume/restart, chart-only UI, minute x-axis labels, paused hover details, tests, and README usage notes.
- Placeholder scan: No banned placeholder terms or vague implementation instructions remain.
- Type consistency: `PlayerCore` functions named in tests match the planned implementation names and the planned HTML calls.
