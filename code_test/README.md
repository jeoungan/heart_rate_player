# Arduino Uno Pulse Sensor Test

## 배선

- Pulse Sensor `VCC` 또는 `+` -> Arduino Uno `5V`
- Pulse Sensor `GND` 또는 `-` -> Arduino Uno `GND`
- Pulse Sensor `Signal`, `S`, 또는 `OUT` -> Arduino Uno `A0`

## 저항이 필요한가?

일반적인 3선식 Arduino pulse sensor 모듈은 외부 저항이 필요 없습니다. 보드 안에 LED 전류 제한, 증폭/필터 회로가 들어 있는 형태가 보통이라서 `5V`, `GND`, `A0`만 연결하면 됩니다.

단, 센서가 모듈이 아니라 LED/포토다이오드 같은 부품만 있는 원시 센서라면 저항과 증폭 회로가 필요할 수 있습니다. 센서에 `VCC`, `GND`, `S/OUT` 핀이 표시되어 있으면 보통 모듈형입니다.

## 실행

1. Arduino IDE에서 `code_test/code_test.ino`를 엽니다.
2. 보드를 `Arduino Uno`로 선택합니다.
3. 포트를 선택하고 업로드합니다.
4. Serial Monitor 또는 Serial Plotter를 `9600 baud`로 엽니다.

Serial Plotter에는 `value1_value2` 그래프 하나만 표시됩니다.

- `value1_value2`: 원본값에서 부드럽게 만든 값을 뺀 차이값

## Processing에서 보기

1. Arduino IDE에서 `code_test.ino`를 업로드합니다.
2. Arduino IDE의 Serial Monitor와 Serial Plotter를 닫습니다.
3. Processing에서 `../processing_value1_value2/processing_value1_value2.pde`를 엽니다.
4. 실행하면 COM9에서 값을 읽어 `value1_value2` 그래프가 Processing 창에 표시됩니다.

받은 값은 `../processing memory` 폴더에 CSV로 저장됩니다.
파일명은 `value1_value2_YYYYMMDD_HHMMSS.csv` 형식입니다.
그래프 y축은 최근 화면에 보이는 값 범위에 맞춰 자동 조절됩니다.
화면 그래프는 최근 약 10초 동향만 보여줍니다.
저장은 1초마다 모아서 처리하므로 오래 실행해도 계속 기록됩니다.
