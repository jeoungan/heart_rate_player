(function attachRecorderCore(root) {
  "use strict";

  function parseSerialValue(line) {
    if (typeof line !== "string") {
      return Number.NaN;
    }

    const trimmed = line.trim();
    const valueText = trimmed.includes(":") ? trimmed.slice(trimmed.indexOf(":") + 1) : trimmed;
    const value = Number.parseFloat(valueText.trim());
    return Number.isFinite(value) ? value : Number.NaN;
  }

  function parseSerialLogText(text) {
    return String(text)
      .split(/\r?\n/)
      .map((line) => {
        const marker = "value1_value2:";
        const index = line.indexOf(marker);
        return parseSerialValue(index >= 0 ? line.slice(index) : line);
      })
      .filter((value) => Number.isFinite(value));
  }

  function pad(number, width) {
    return String(number).padStart(width, "0");
  }

  function formatFileTimestamp(date) {
    return (
      pad(date.getFullYear(), 4) +
      pad(date.getMonth() + 1, 2) +
      pad(date.getDate(), 2) +
      "_" +
      pad(date.getHours(), 2) +
      pad(date.getMinutes(), 2) +
      pad(date.getSeconds(), 2)
    );
  }

  function formatLocalTimestamp(date) {
    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absolute = Math.abs(offsetMinutes);

    return (
      pad(date.getFullYear(), 4) +
      "-" +
      pad(date.getMonth() + 1, 2) +
      "-" +
      pad(date.getDate(), 2) +
      "T" +
      pad(date.getHours(), 2) +
      ":" +
      pad(date.getMinutes(), 2) +
      ":" +
      pad(date.getSeconds(), 2) +
      "." +
      pad(date.getMilliseconds(), 3) +
      sign +
      pad(Math.floor(absolute / 60), 2) +
      ":" +
      pad(absolute % 60, 2)
    );
  }

  class HeartRateDetector {
    constructor() {
      this.smoothed = 0;
      this.envelope = 0;
      this.previous = 0;
      this.wasRising = false;
      this.lastBeatMs = null;
      this.bpm = 0;
      this.sampleCount = 0;
    }

    update(value, nowMs) {
      this.sampleCount += 1;
      this.smoothed += (value - this.smoothed) * 0.28;

      const magnitude = Math.abs(this.smoothed);
      if (magnitude > this.envelope) {
        this.envelope += (magnitude - this.envelope) * 0.2;
      } else {
        this.envelope *= 0.995;
      }

      const threshold = Math.max(8, this.envelope * 0.55);
      const peak = this.wasRising && this.previous > this.smoothed && this.previous > threshold;
      const interval = this.lastBeatMs === null ? 0 : nowMs - this.lastBeatMs;
      const validInterval = interval >= 300 && interval <= 2000;
      let detectedBpm = 0;

      if (peak) {
        if (this.lastBeatMs !== null && validInterval) {
          const instantBpm = 60000 / interval;
          this.bpm = this.bpm === 0 ? instantBpm : this.bpm * 0.75 + instantBpm * 0.25;
          detectedBpm = Math.round(this.bpm);
        } else if (this.lastBeatMs !== null && interval > 2000) {
          this.bpm = 0;
        }

        this.lastBeatMs = nowMs;
      }

      this.wasRising = this.smoothed > this.previous;
      this.previous = this.smoothed;

      return {
        bpm: detectedBpm,
        smoothed: this.smoothed,
        threshold,
        peak,
      };
    }
  }

  function escapeXml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cellReference(column, row) {
    return column + row;
  }

  function textCell(column, row, value) {
    return (
      '<c r="' +
      cellReference(column, row) +
      '" t="inlineStr"><is><t>' +
      escapeXml(value) +
      "</t></is></c>"
    );
  }

  function numberCell(column, row, value) {
    return '<c r="' + cellReference(column, row) + '"><v>' + Number(value).toFixed(2) + "</v></c>";
  }

  function buildWorksheet(rows) {
    const sheetRows = [
      '<row r="1">' +
        textCell("A", 1, "timestamp") +
        textCell("B", 1, "elapsed_ms") +
        textCell("C", 1, "heart_rate_bpm") +
        "</row>",
    ];

    rows.forEach((entry, index) => {
      const row = index + 2;
      sheetRows.push(
        '<row r="' +
          row +
          '">' +
          textCell("A", row, entry.timestamp) +
          numberCell("B", row, entry.elapsedMs) +
          numberCell("C", row, entry.bpm) +
          "</row>"
      );
    });

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols><col min="1" max="1" width="30"/><col min="2" max="3" width="16"/></cols>' +
      "<sheetData>" +
      sheetRows.join("") +
      "</sheetData></worksheet>"
    );
  }

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    "</Types>";

  const relsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    "</Relationships>";

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    "<sheets><sheet name=\"heart_rate\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";

  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    "</Relationships>";

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(text);
    }

    return Uint8Array.from(Buffer.from(text, "utf8"));
  }

  function writeUint16(output, value) {
    output.push(value & 0xff, (value >>> 8) & 0xff);
  }

  function writeUint32(output, value) {
    output.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
  }

  function writeBytes(output, bytes) {
    for (let i = 0; i < bytes.length; i += 1) {
      output.push(bytes[i]);
    }
  }

  function createZip(files) {
    const output = [];
    const central = [];

    files.forEach((file) => {
      const nameBytes = utf8Bytes(file.name);
      const dataBytes = utf8Bytes(file.content);
      const crc = crc32(dataBytes);
      const localOffset = output.length;

      writeUint32(output, 0x04034b50);
      writeUint16(output, 20);
      writeUint16(output, 0);
      writeUint16(output, 0);
      writeUint16(output, 0);
      writeUint16(output, 0);
      writeUint32(output, crc);
      writeUint32(output, dataBytes.length);
      writeUint32(output, dataBytes.length);
      writeUint16(output, nameBytes.length);
      writeUint16(output, 0);
      writeBytes(output, nameBytes);
      writeBytes(output, dataBytes);

      writeUint32(central, 0x02014b50);
      writeUint16(central, 20);
      writeUint16(central, 20);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint32(central, crc);
      writeUint32(central, dataBytes.length);
      writeUint32(central, dataBytes.length);
      writeUint16(central, nameBytes.length);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint16(central, 0);
      writeUint32(central, 0);
      writeUint32(central, localOffset);
      writeBytes(central, nameBytes);
    });

    const centralOffset = output.length;
    writeBytes(output, central);

    writeUint32(output, 0x06054b50);
    writeUint16(output, 0);
    writeUint16(output, 0);
    writeUint16(output, files.length);
    writeUint16(output, files.length);
    writeUint32(output, central.length);
    writeUint32(output, centralOffset);
    writeUint16(output, 0);

    return Uint8Array.from(output);
  }

  function createXlsxBytes(rows) {
    return createZip([
      { name: "[Content_Types].xml", content: contentTypesXml },
      { name: "_rels/.rels", content: relsXml },
      { name: "xl/workbook.xml", content: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", content: workbookRelsXml },
      { name: "xl/worksheets/sheet1.xml", content: buildWorksheet(rows) },
    ]);
  }

  const api = {
    HeartRateDetector,
    createXlsxBytes,
    formatFileTimestamp,
    formatLocalTimestamp,
    parseSerialLogText,
    parseSerialValue,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  root.RecorderCore = api;
})(typeof window !== "undefined" ? window : globalThis);
