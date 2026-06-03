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
