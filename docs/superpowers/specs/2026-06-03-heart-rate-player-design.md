# Heart Rate Player Design

## Goal

Create a standalone HTML-based heart-rate playback app that reconstructs the existing recorder app's `value1_value2` waveform chart from a saved `serial_monitor_*.txt` file.

## Project Context

- The existing recorder lives in `heart_rate_recorder/`.
- `heart_rate_recorder/heart_rate_recorder.html` already supports loading saved serial monitor text files by file picker and by `?data=...`.
- `heart_rate_recorder/recorder_core.js` already parses serial values and estimates BPM from the waveform.
- The root folder is not currently a git repository, but the new player should be structured so it can be deployed with GitHub Pages or another static host.

## Recommended Structure

Create a new `heart_rate_player/` folder for the playback-only app.

- `heart_rate_player/heart_rate_player.html`: static single-page player UI and canvas renderer.
- `heart_rate_player/player_core.js`: parsing, timestamp handling, playback timeline, hover lookup, and testable helpers.
- `heart_rate_player/player_core.test.js`: Node-based tests for parsing and playback timeline behavior.
- Reuse existing logic from `heart_rate_recorder/recorder_core.js` where it fits, especially serial value parsing and heart-rate detection behavior.

This keeps the recorder and player roles separate while preserving the same data format.

## Data Source

The player reads `serial_monitor_*.txt` files. Each useful line has this shape:

```text
2026-06-03T15:03:01.004+09:00 value1_value2:-9
```

The app must support:

- File picker loading, like the recorder app's existing "load recording" behavior.
- URL parameter loading with `?data=../serial_monitor_20260603_150257.txt` for static deployment.
- Lines without valid `value1_value2` data are ignored.
- Valid timestamps are used as the playback timeline. If a valid line has no parseable timestamp, the app may fall back to sample index timing, but timestamped recorder files are the target format.

## UI

The chart is the primary interface. The player does not need a text serial monitor.

Top area:

- Current timestamp with millisecond precision.
- Current BPM, computed during playback from the loaded waveform.
- Loaded file name and sample count.

Main area:

- A canvas waveform chart that follows the same visual behavior as the existing recorder chart:
  - recent visible samples only,
  - y-axis auto scale with a minimum visible span,
  - light grid,
  - blue waveform line,
  - stable layout on desktop and mobile.
- The x-axis background labels show time only to the minute, such as `15:03`, `15:04`.
- When playback is paused and the user hovers the chart, show detailed data for the nearest point:
  - full timestamp,
  - raw `value1_value2`,
  - sample index.

Controls:

- File select.
- Restart from beginning.
- Playback speeds: slower options plus `x1`, `x5`, `x10`.
- Pause and resume.
- Show the active speed clearly.

## Playback Behavior

- Playback follows the real timestamp gaps in the source file.
- Speed controls divide or multiply those real gaps:
  - slower: `x0.25` and `x0.5`,
  - normal: `x1`,
  - fast: `x5`, `x10`.
- Pause freezes the chart and current timestamp.
- Resume continues from the same sample.
- Restart resets index, BPM detector state, visible samples, hover state, and chart scale.
- At the end of the file, playback stops and keeps the final chart visible.

## Error Handling

- If a file has no valid samples, show a clear status message and keep controls disabled except file select.
- If `?data=...` fetch fails, show the HTTP or loading error.
- If the browser cannot load local files by URL because of direct file access restrictions, the user can still use the file picker.

## Testing

Add focused tests before implementation for:

- Parsing timestamped serial monitor lines into `{ timestampMs, timestampText, value }`.
- Ignoring malformed lines.
- Building a playback schedule from real timestamp gaps.
- Mapping speed values to delayed playback intervals.
- Finding the nearest sample for a hover x-position.

Canvas rendering can be verified manually in the browser after automated helper tests pass.

## Out Of Scope

- Recording from Arduino serial ports.
- Saving new Excel files.
- Text serial monitor playback.
- Editing or exporting the loaded data.
