import processing.serial.*;
import java.io.File;

final int BAUD_RATE = 9600;
final String SERIAL_PORT_NAME = "COM9";
final int VISIBLE_SAMPLE_LIMIT = 500;
final int FLUSH_INTERVAL_MS = 1000;

Serial arduinoPort;
PrintWriter memoryWriter;
StringBuilder memoryBuffer = new StringBuilder();

float[] samples = new float[VISIBLE_SAMPLE_LIMIT];
int sampleWriteIndex = 0;
int visibleSampleCount = 0;
int lastFlushMs = 0;
long totalSamples = 0;

String graphName = "value1_value2";
String statusText = "Waiting for serial data...";
String memoryFilePath = "";
float latestValue = 0;
int savedSamples = 0;
float viewMin = -10;
float viewMax = 10;
boolean viewScaleReady = false;

void setup() {
  size(1000, 520);
  surface.setTitle("Arduino value1_value2 Plotter");
  frameRate(30);
  smooth(4);
  setupMemoryFile();

  String[] ports = Serial.list();
  println("Available serial ports:");
  printArray(ports);

  try {
    arduinoPort = new Serial(this, SERIAL_PORT_NAME, BAUD_RATE);
    arduinoPort.bufferUntil('\n');
    statusText = "Connected: " + SERIAL_PORT_NAME + " @ " + BAUD_RATE + " baud";
  } catch (Exception error) {
    statusText = "Could not open " + SERIAL_PORT_NAME + ". Close Serial Monitor and restart.";
    println(statusText);
    println(error);
  }
}

void draw() {
  flushMemoryIfNeeded(false);
  float[] visibleSamples = visibleSamplesSnapshot();
  updateViewScale(visibleSamples);

  background(14, 18, 24);
  drawFrame();
  drawGrid();
  drawZeroLine();
  drawSignal(visibleSamples);
  drawLabels();
}

void serialEvent(Serial port) {
  String line = trim(port.readStringUntil('\n'));

  if (line == null || line.length() == 0) {
    return;
  }

  float value = parseValue(line);

  if (Float.isNaN(value)) {
    statusText = "Ignored serial line: " + line;
    return;
  }

  latestValue = value;
  addVisibleSample(value);
  saveSample(value);
}

void setupMemoryFile() {
  File memoryFolder = new File(sketchPath(".."), "processing memory");
  memoryFolder.mkdirs();

  String timestamp =
    nf(year(), 4) +
    nf(month(), 2) +
    nf(day(), 2) +
    "_" +
    nf(hour(), 2) +
    nf(minute(), 2) +
    nf(second(), 2);

  File memoryFile = new File(memoryFolder, "value1_value2_" + timestamp + ".csv");
  memoryFilePath = memoryFile.getAbsolutePath();
  memoryWriter = createWriter(memoryFilePath);
  memoryWriter.println("elapsed_ms,value1_value2");
  memoryWriter.flush();

  println("Saving serial values to:");
  println(memoryFilePath);
}

void saveSample(float value) {
  synchronized (memoryBuffer) {
    memoryBuffer.append(millis());
    memoryBuffer.append(',');
    memoryBuffer.append(value);
    memoryBuffer.append('\n');
    savedSamples++;
  }
}

void flushMemoryIfNeeded(boolean force) {
  if (memoryWriter == null) {
    return;
  }

  int now = millis();

  if (!force && now - lastFlushMs < FLUSH_INTERVAL_MS) {
    return;
  }

  String pendingText = "";

  synchronized (memoryBuffer) {
    if (memoryBuffer.length() > 0) {
      pendingText = memoryBuffer.toString();
      memoryBuffer.setLength(0);
    }
  }

  if (pendingText.length() > 0) {
    memoryWriter.print(pendingText);
    memoryWriter.flush();
  }

  lastFlushMs = now;
}

float parseValue(String line) {
  int colonIndex = line.indexOf(':');
  String valueText = colonIndex >= 0 ? line.substring(colonIndex + 1) : line;

  try {
    return Float.parseFloat(trim(valueText));
  } catch (Exception error) {
    return Float.NaN;
  }
}

void addVisibleSample(float value) {
  synchronized (samples) {
    samples[sampleWriteIndex] = value;
    sampleWriteIndex = (sampleWriteIndex + 1) % VISIBLE_SAMPLE_LIMIT;
    visibleSampleCount = min(visibleSampleCount + 1, VISIBLE_SAMPLE_LIMIT);
    totalSamples++;
  }
}

float[] visibleSamplesSnapshot() {
  synchronized (samples) {
    float[] snapshot = new float[visibleSampleCount];
    int firstIndex = (sampleWriteIndex - visibleSampleCount + VISIBLE_SAMPLE_LIMIT) % VISIBLE_SAMPLE_LIMIT;

    for (int i = 0; i < visibleSampleCount; i++) {
      snapshot[i] = samples[(firstIndex + i) % VISIBLE_SAMPLE_LIMIT];
    }

    return snapshot;
  }
}

void updateViewScale(float[] visibleSamples) {
  if (visibleSamples.length == 0) {
    return;
  }

  float minValue = visibleSamples[0];
  float maxValue = visibleSamples[0];

  for (float value : visibleSamples) {
    minValue = min(minValue, value);
    maxValue = max(maxValue, value);
  }

  minValue = min(minValue, 0);
  maxValue = max(maxValue, 0);

  float span = maxValue - minValue;

  if (span < 4) {
    float center = (minValue + maxValue) * 0.5;
    minValue = center - 2;
    maxValue = center + 2;
    span = 4;
  }

  float padding = max(1.0, span * 0.18);
  float targetMin = minValue - padding;
  float targetMax = maxValue + padding;

  if (!viewScaleReady) {
    viewMin = targetMin;
    viewMax = targetMax;
    viewScaleReady = true;
    return;
  }

  viewMin = lerp(viewMin, targetMin, 0.18);
  viewMax = lerp(viewMax, targetMax, 0.18);
}

void drawFrame() {
  noStroke();
  fill(22, 28, 36);
  rect(48, 54, width - 96, height - 118, 6);
}

void drawGrid() {
  stroke(48, 58, 70);
  strokeWeight(1);

  for (int i = 0; i <= 8; i++) {
    float x = map(i, 0, 8, 48, width - 48);
    line(x, 54, x, height - 64);
  }

  for (int i = 0; i <= 6; i++) {
    float y = map(i, 0, 6, 54, height - 64);
    line(48, y, width - 48, y);
  }
}

void drawZeroLine() {
  float zeroY = map(0, viewMin, viewMax, height - 64, 54);
  stroke(112, 124, 138);
  strokeWeight(1.5);
  line(48, zeroY, width - 48, zeroY);
}

void drawSignal(float[] visibleSamples) {
  if (visibleSamples.length < 2) {
    return;
  }

  noFill();
  stroke(62, 207, 142);
  strokeWeight(2.5);
  beginShape();

  for (int i = 0; i < visibleSamples.length; i++) {
    float x = map(i, 0, max(1, visibleSamples.length - 1), 48, width - 48);
    float y = map(visibleSamples[i], viewMin, viewMax, height - 64, 54);
    vertex(x, y);
  }

  endShape();
}

void drawLabels() {
  fill(232, 238, 245);
  textSize(22);
  textAlign(LEFT, TOP);
  text(graphName, 48, 18);

  textSize(14);
  fill(169, 179, 190);
  text(statusText, 180, 24);

  textAlign(RIGHT, TOP);
  fill(62, 207, 142);
  text("latest: " + nf(latestValue, 0, 1), width - 48, 24);

  textSize(12);
  fill(169, 179, 190);
  text(
    "scale: " + nf(viewMin, 0, 1) + " to " + nf(viewMax, 0, 1) +
    "   visible: last ~10s" +
    "   saved: " + totalSamples,
    width - 48,
    50
  );

  textSize(12);
  fill(130, 142, 154);
  textAlign(LEFT, BOTTOM);
  text("saving: processing memory/" + new File(memoryFilePath).getName(), 48, height - 22);
}

void exit() {
  if (memoryWriter != null) {
    flushMemoryIfNeeded(true);
    memoryWriter.close();
  }

  super.exit();
}
