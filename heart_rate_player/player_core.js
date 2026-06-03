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
