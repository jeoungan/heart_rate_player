/*
  Arduino Uno + 3-wire pulse sensor module

  Wiring:
    Pulse Sensor VCC / +  -> Arduino 5V
    Pulse Sensor GND / -  -> Arduino GND
    Pulse Sensor Signal/S -> Arduino A0

  Open Serial Monitor or Serial Plotter at 9600 baud.
*/

const int PULSE_PIN = A0;
const unsigned long SAMPLE_INTERVAL_MS = 20;

int smoothedValue = 0;
unsigned long lastSampleTime = 0;

void setup() {
  Serial.begin(9600);
  pinMode(PULSE_PIN, INPUT);

  smoothedValue = analogRead(PULSE_PIN);
}

void loop() {
  unsigned long now = millis();

  if (now - lastSampleTime >= SAMPLE_INTERVAL_MS) {
    lastSampleTime = now;

    int rawValue = analogRead(PULSE_PIN);

    // Lightweight smoothing so the Serial Plotter is easier to read.
    smoothedValue = (smoothedValue * 9 + rawValue) / 10;

    int valueDifference = rawValue - smoothedValue;

    Serial.print("value1_value2:");
    Serial.println(valueDifference);
  }
}
