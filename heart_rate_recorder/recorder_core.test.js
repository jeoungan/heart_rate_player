const assert = require("assert");
const {
  HeartRateDetector,
  createXlsxBytes,
  formatFileTimestamp,
  parseSerialValue,
  parseSerialLogText,
} = require("./recorder_core");

assert.strictEqual(parseSerialValue("value1_value2:17"), 17);
assert.strictEqual(parseSerialValue("value1_value2:-8.5"), -8.5);
assert(Number.isNaN(parseSerialValue("hello")));

assert.deepStrictEqual(
  parseSerialLogText(
    [
      "2026-06-03T15:30:12.123+09:00 value1_value2:17",
      "2026-06-03T15:30:12.143+09:00 value1_value2:-4",
      "bad line",
      "value1_value2:8",
    ].join("\n")
  ),
  [17, -4, 8]
);

{
  const detector = new HeartRateDetector();
  const intervalMs = 20;
  const bpm = 72;
  const period = 60000 / bpm;
  const detected = [];

  for (let i = 0; i < 800; i += 1) {
    const nowMs = i * intervalMs;
    const phase = nowMs % period;
    const pulse = phase < 120 ? 45 * Math.sin((Math.PI * phase) / 120) : 0;
    const noise = i % 17 === 0 ? 2 : 0;
    const result = detector.update(pulse + noise, nowMs);

    if (result.bpm > 0) {
      detected.push(result.bpm);
    }
  }

  const last = detected.at(-1);
  assert(last >= 68 && last <= 76, `expected BPM near 72, got ${last}`);
}

{
  const rows = [
    { timestamp: "2026-06-03T12:00:00.000+09:00", elapsedMs: 1000, bpm: 72 },
    { timestamp: "2026-06-03T12:00:01.000+09:00", elapsedMs: 2000, bpm: 73 },
  ];
  const bytes = createXlsxBytes(rows);
  const signature = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);

  assert.strictEqual(signature, "PK\u0003\u0004");
  assert(bytes.length > 1000, "xlsx should contain workbook XML parts");
}

assert.match(formatFileTimestamp(new Date("2026-06-03T12:34:56+09:00")), /^\d{8}_\d{6}$/);

console.log("recorder core tests passed");
