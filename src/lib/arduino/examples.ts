// Example Arduino sketches shipped with the simulator.

export interface ExampleSketch {
  id: string;
  name: string;
  description: string;
  code: string;
  // optional: recommended components to auto-add
  components?: Array<{
    type: string;
    name: string;
    pins: Record<string, number>;
    config?: Record<string, unknown>;
  }>;
}

export const EXAMPLES: ExampleSketch[] = [
  {
    id: 'blink',
    name: 'Blink',
    description: 'Blink LED on pin 13 (built-in)',
    code: `// Blink — menyalakan LED built-in (pin 13) setiap 1 detik.
// Contoh klasik Arduino "Hello World".

#define LED 13

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(1000);
  digitalWrite(LED, LOW);
  delay(1000);
}
`,
    components: [
      {
        type: 'led',
        name: 'LED Built-in',
        pins: { anode: 13 },
        config: { color: '#22c55e' },
      },
    ],
  },
  {
    id: 'fade',
    name: 'Fade (PWM)',
    description: 'Smoothly fade an LED using PWM on pin 9',
    code: `// Fade — memudarkan LED dengan PWM pada pin 9.

#define LED 9
int brightness = 0;
int fadeAmount = 5;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  analogWrite(LED, brightness);
  brightness = brightness + fadeAmount;
  if (brightness <= 0 || brightness >= 255) {
    fadeAmount = -fadeAmount;
  }
  delay(30);
}
`,
    components: [
      {
        type: 'led',
        name: 'PWM LED',
        pins: { anode: 9 },
        config: { color: '#3b82f6' },
      },
    ],
  },
  {
    id: 'button',
    name: 'Button → LED',
    description: 'Read a pushbutton on pin 2 and toggle LED on pin 13',
    code: `// Button — nyalakan LED saat tombol ditekan.
// Tombol pada pin 2 (INPUT_PULLUP), LED pada pin 13.

#define BUTTON 2
#define LED 13
int lastState = HIGH;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Tekan tombol!");
}

void loop() {
  int state = digitalRead(BUTTON);
  if (state == LOW) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
  if (state != lastState) {
    Serial.print("Tombol ");
    Serial.println(state == LOW ? "ditekan" : "dilepas");
    lastState = state;
  }
  delay(10);
}
`,
    components: [
      {
        type: 'button',
        name: 'Push Button',
        pins: { signal: 2 },
        config: { usePullup: true },
      },
      {
        type: 'led',
        name: 'Status LED',
        pins: { anode: 13 },
        config: { color: '#22c55e' },
      },
    ],
  },
  {
    id: 'pot-fade',
    name: 'Potentiometer → LED',
    description: 'Control LED brightness with a potentiometer',
    code: `// Potentiometer → LED brightness
// Pot pada A0, LED PWM pada pin 9.

#define POT A0
#define LED 9

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int v = analogRead(POT);          // 0..1023
  int pwm = map(v, 0, 1023, 0, 255);
  analogWrite(LED, pwm);
  Serial.print("Pot=");
  Serial.print(v);
  Serial.print("  PWM=");
  Serial.println(pwm);
  delay(100);
}
`,
    components: [
      {
        type: 'potentiometer',
        name: 'Potentiometer',
        pins: { wiper: 14 },
      },
      {
        type: 'led',
        name: 'PWM LED',
        pins: { anode: 9 },
        config: { color: '#3b82f6' },
      },
    ],
  },
  {
    id: 'servo-sweep',
    name: 'Servo Sweep',
    description: 'Sweep a servo motor 0–180° back and forth',
    code: `// Servo Sweep — gerakkan servo bolak-balik 0..180 derajat.
#include <Servo.h>

Servo myservo;
int pos = 0;

void setup() {
  myservo.attach(9);
  Serial.begin(9600);
  Serial.println("Servo mulai menyapu...");
}

void loop() {
  for (pos = 0; pos <= 180; pos += 1) {
    myservo.write(pos);
    delay(15);
  }
  for (pos = 180; pos >= 0; pos -= 1) {
    myservo.write(pos);
    delay(15);
  }
}
`,
    components: [
      {
        type: 'servo',
        name: 'Servo Motor',
        pins: { signal: 9 },
        config: { attached: false, min: 544, max: 2400 },
      },
    ],
  },
  {
    id: 'knight-rider',
    name: 'Knight Rider',
    description: 'Chasing LEDs pattern on 6 pins',
    code: `// Knight Rider — efek LED menyala berurutan.
// LED pada pin 3,5,6,9,10,11 (semua pin PWM).

int pins[] = {3, 5, 6, 9, 10, 11};
int nPins = 6;
int idx = 0;
int dir = 1;

void setup() {
  for (int i = 0; i < nPins; i++) {
    pinMode(pins[i], OUTPUT);
  }
}

void loop() {
  for (int i = 0; i < nPins; i++) {
    analogWrite(pins[i], i == idx ? 255 : 30);
  }
  idx += dir;
  if (idx <= 0 || idx >= nPins - 1) {
    dir = -dir;
  }
  delay(120);
}
`,
    components: [
      { type: 'led', name: 'LED 1', pins: { anode: 3 }, config: { color: '#ef4444' } },
      { type: 'led', name: 'LED 2', pins: { anode: 5 }, config: { color: '#f97316' } },
      { type: 'led', name: 'LED 3', pins: { anode: 6 }, config: { color: '#eab308' } },
      { type: 'led', name: 'LED 4', pins: { anode: 9 }, config: { color: '#22c55e' } },
      { type: 'led', name: 'LED 5', pins: { anode: 10 }, config: { color: '#06b6d4' } },
      { type: 'led', name: 'LED 6', pins: { anode: 11 }, config: { color: '#a855f7' } },
    ],
  },
  {
    id: 'lcd-hello',
    name: 'LCD Hello World',
    description: 'Display text on a 16x2 LCD',
    code: `// LCD 16x2 — Hello World
#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 5, 4, 3, 2);

void setup() {
  lcd.begin(16, 2);
  lcd.setCursor(0, 0);
  lcd.print("Hello, Arduino!");
  lcd.setCursor(0, 1);
  lcd.print("Simulator Mr.Merdeka");
}

void loop() {
  // Tidak ada apa-apa — tampilan statis
}
`,
    components: [
      {
        type: 'lcd1602',
        name: 'LCD 16x2',
        pins: { rs: 12, e: 11, d4: 5, d5: 4, d6: 3, d7: 2 },
        config: { rows: 2, cols: 16 },
      },
    ],
  },
  {
    id: 'rgb-cycle',
    name: 'RGB LED Cycle',
    description: 'Cycle colors on a common-cathode RGB LED',
    code: `// RGB LED Cycle — sirkulasi warna.
// R=9, G=10, B=11 (PWM).

#define R 9
#define G 10
#define B 11

void setup() {
  pinMode(R, OUTPUT);
  pinMode(G, OUTPUT);
  pinMode(B, OUTPUT);
}

void loop() {
  // Red
  analogWrite(R, 255); analogWrite(G, 0); analogWrite(B, 0);
  delay(500);
  // Green
  analogWrite(R, 0); analogWrite(G, 255); analogWrite(B, 0);
  delay(500);
  // Blue
  analogWrite(R, 0); analogWrite(G, 0); analogWrite(B, 255);
  delay(500);
  // White
  analogWrite(R, 255); analogWrite(G, 255); analogWrite(B, 255);
  delay(500);
}
`,
    components: [
      {
        type: 'rgb',
        name: 'RGB LED',
        pins: { r: 9, g: 10, b: 11 },
        config: { commonAnode: false },
      },
    ],
  },
  {
    id: 'serial-echo',
    name: 'Serial Echo',
    description: 'Read text from Serial Monitor and echo it back',
    code: `// Serial Echo — baca dari Serial dan kirim balik.
// Ketik teks di Serial Monitor, lalu klik "Kirim".

void setup() {
  Serial.begin(9600);
  Serial.println("Serial Echo siap. Ketik sesuatu...");
}

void loop() {
  if (Serial.available() > 0) {
    String s = Serial.readStringUntil('\\n');
    Serial.print("Anda mengetik: ");
    Serial.println(s);
  }
}
`,
  },
  {
    id: 'temp-monitor',
    name: 'LM35 Temperature',
    description: 'Read temperature from LM35 sensor on A0',
    code: `// LM35 — sensor suhu analog pada A0.
// Vout = 10mV/°C. analogRead * (5/1024) / 0.01 = °C.

#define LM35 A0

void setup() {
  Serial.begin(9600);
}

void loop() {
  int v = analogRead(LM35);
  float tempC = (v * 5.0 / 1024.0) / 0.01;
  Serial.print("Suhu = ");
  Serial.print(tempC);
  Serial.println(" C");
  delay(1000);
}
`,
    components: [
      {
        type: 'tempsensor',
        name: 'LM35',
        pins: { signal: 14 },
        config: { kind: 'lm35' },
      },
    ],
  },
  {
    id: 'buzzer-melody',
    name: 'Buzzer Melody',
    description: 'Play a simple melody on a buzzer',
    code: `// Buzzer Melody — mainkan nada sederhana.
#define BUZZER 8

int melody[] = {262, 294, 330, 349, 392, 440, 494, 523};
int nNotes = 8;

void setup() {
  pinMode(BUZZER, OUTPUT);
}

void loop() {
  for (int i = 0; i < nNotes; i++) {
    tone(BUZZER, melody[i], 200);
    delay(250);
  }
  noTone(BUZZER);
  delay(500);
}
`,
    components: [
      {
        type: 'buzzer',
        name: 'Buzzer',
        pins: { signal: 8 },
      },
    ],
  },
  {
    id: 'ultrasonic',
    name: 'HC-SR04 Distance',
    description: 'Measure distance with ultrasonic sensor',
    code: `// HC-SR04 — sensor jarak ultrasonik.
#define TRIG 7
#define ECHO 6

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}

void loop() {
  // Trigger pulse
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);

  long duration = pulseIn(ECHO, HIGH);
  float distance = duration / 58.0;

  Serial.print("Jarak = ");
  Serial.print(distance);
  Serial.println(" cm");
  delay(500);
}
`,
    components: [
      {
        type: 'ultrasonic',
        name: 'HC-SR04',
        pins: { trigger: 7, echo: 6 },
        config: { distance: 50 },
      },
    ],
  },
  {
    id: 'ldr',
    name: 'LDR Light Sensor',
    description: 'Measure light level with photoresistor',
    code: `// LDR — photoresistor pada A0.
#define LDR A0
#define LED 13

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int v = analogRead(LDR);
  Serial.print("Cahaya = ");
  Serial.println(v);
  if (v < 400) {
    digitalWrite(LED, HIGH); // gelap → nyalakan LED
  } else {
    digitalWrite(LED, LOW);
  }
  delay(200);
}
`,
    components: [
      { type: 'ldr', name: 'LDR', pins: { signal: 14 } },
      { type: 'led', name: 'Auto LED', pins: { anode: 13 }, config: { color: '#22c55e' } },
    ],
  },
  {
    id: 'relay-control',
    name: 'Relay Control',
    description: 'Toggle a relay on/off every 2 seconds',
    code: `// Relay Control — energize relay setiap 2 detik.
#define RELAY 8

void setup() {
  pinMode(RELAY, OUTPUT);
  Serial.begin(9600);
  Serial.println("Relay siap.");
}

void loop() {
  digitalWrite(RELAY, HIGH);
  Serial.println("Relay ENERGIZED (NO terhubung)");
  delay(2000);
  digitalWrite(RELAY, LOW);
  Serial.println("Relay IDLE (NC terhubung)");
  delay(2000);
}
`,
    components: [
      { type: 'relay', name: 'Relay DC', pins: { signal: 8 }, config: { trigger: 'HIGH' } },
    ],
  },
  {
    id: 'dc-motor-l298n',
    name: 'DC Motor (L298N)',
    description: 'Drive a DC motor forward, reverse, and stop with L298N',
    code: `// DC Motor control via L298N driver.
// ENA = pin 9 (PWM speed), IN1 = pin 7, IN2 = pin 6.

#define ENA 9
#define IN1 7
#define IN2 6

void setup() {
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  Serial.begin(9600);
  Serial.println("Motor siap.");
}

void motorForward(int speed) {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, speed);
}

void motorReverse(int speed) {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  analogWrite(ENA, speed);
}

void motorStop() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 0);
}

void loop() {
  Serial.println("Maju 100%");
  motorForward(255);
  delay(2000);

  Serial.println("Maju 50%");
  motorForward(128);
  delay(2000);

  Serial.println("Stop");
  motorStop();
  delay(1000);

  Serial.println("Mundur 75%");
  motorReverse(192);
  delay(2000);

  Serial.println("Stop");
  motorStop();
  delay(1000);
}
`,
    components: [
      { type: 'dcmotor', name: 'Motor DC', pins: { enable: 9, in1: 7, in2: 6 } },
    ],
  },
  {
    id: 'pir-motion',
    name: 'PIR Motion Detector',
    description: 'Detect motion and trigger LED + Serial alert',
    code: `// PIR Motion Detector — sensor gerak pada pin 2.
// Saat gerakan terdeteksi, LED built-in menyala dan Serial mencatat waktu.

#define PIR 2
#define LED 13

void setup() {
  pinMode(PIR, INPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("PIR siap. Klik sensor untuk simulasi gerakan.");
}

void loop() {
  int motion = digitalRead(PIR);
  if (motion == HIGH) {
    digitalWrite(LED, HIGH);
    Serial.print("GERAKAN terdeteksi pada t=");
    Serial.print(millis() / 1000);
    Serial.println("s");
  } else {
    digitalWrite(LED, LOW);
  }
  delay(200);
}
`,
    components: [
      { type: 'pir', name: 'Sensor PIR', pins: { signal: 2 } },
      { type: 'led', name: 'Status LED', pins: { anode: 13 }, config: { color: '#ef4444' } },
    ],
  },
  {
    id: 'keypad-input',
    name: 'Keypad Input',
    description: 'Read keys from a 4x4 matrix keypad',
    code: `// Keypad 4x4 — baca tombol yang ditekan.
// Layout: 1 2 3 A / 4 5 6 B / 7 8 9 C / * 0 # D
// Row pins: 5,4,3,2 | Col pins: 9,8,7,6
#include <Keypad.h>

const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1','2','3','A'},
  {'4','5','6','B'},
  {'7','8','9','C'},
  {'*','0','#','D'}
};
byte rowPins[ROWS] = {5, 4, 3, 2};
byte colPins[COLS] = {9, 8, 7, 6};

Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

void setup() {
  Serial.begin(9600);
  Serial.println("Keypad siap. Klik tombol pada visual keypad!");
}

void loop() {
  char key = keypad.getKey();
  if (key) {
    Serial.print("Tombol ditekan: ");
    Serial.println(key);
  }
}
`,
    components: [
      {
        type: 'keypad',
        name: 'Matrix Keypad',
        pins: {
          row1: 5, row2: 4, row3: 3, row4: 2,
          col1: 9, col2: 8, col3: 7, col4: 6,
        },
        config: {
          rows: 4,
          cols: 4,
          keys: ['1','2','3','A','4','5','6','B','7','8','9','C','*','0','#','D'],
          queue: [],
          lastPressed: '',
        },
      },
    ],
  },
  {
    id: 'stepper-rotate',
    name: 'Stepper Sweep',
    description: 'Sweep a 28BYJ-48 stepper 0-360° forward and back',
    code: `// Stepper Motor — 28BYJ-48 via ULN2003 driver.
// 2048 steps per revolution (half-step mode).
// Pins: IN1=8, IN2=9, IN3=10, IN4=11.
#include <Stepper.h>

const int STEPS_PER_REV = 2048;
Stepper myStepper(STEPS_PER_REV, 8, 9, 10, 11);

void setup() {
  myStepper.setSpeed(15); // 15 RPM
  Serial.begin(9600);
  Serial.println("Stepper siap.");
}

void loop() {
  Serial.println("Putar searah jarum jam (1 putaran penuh)...");
  myStepper.step(STEPS_PER_REV);
  delay(500);

  Serial.println("Putar berlawanan arah jarum jam (1 putaran penuh)...");
  myStepper.step(-STEPS_PER_REV);
  delay(500);
}
`,
    components: [
      {
        type: 'stepper',
        name: 'Stepper Motor',
        pins: { in1: 8, in2: 9, in3: 10, in4: 11 },
        config: { stepsPerRev: 2048, rpm: 15, stepCount: 0, angle: 0 },
      },
    ],
  },
  {
    id: 'neopixel-rainbow',
    name: 'NeoPixel Rainbow',
    description: 'Animate a rainbow pattern on an 8-LED NeoPixel strip',
    code: `// NeoPixel Rainbow — animasi rainbow pada strip 8 LED.
// Strip data pin = 6.
#include <Adafruit_NeoPixel.h>

#define PIN 6
#define NUMPIXELS 8

Adafruit_NeoPixel strip(NUMPIXELS, PIN, NEO_GRB + NEO_KHZ800);

void setup() {
  strip.begin();
  strip.setBrightness(64);
  strip.clear();
  strip.show();
  Serial.begin(9600);
  Serial.println("NeoPixel siap.");
}

void loop() {
  static int head = 0;
  static unsigned long lastUpdate = 0;
  if (millis() - lastUpdate > 80) {
    lastUpdate = millis();
    // Shift the rainbow pattern
    for (int i = 0; i < NUMPIXELS; i++) {
      int hue = ((i + head) * 360 / NUMPIXELS) % 360;
      uint32_t color = strip.ColorHSV((uint16_t)(hue * 65536L / 360));
      strip.setPixelColor(i, color);
    }
    strip.show();
    head = (head + 1) % NUMPIXELS;
  }
}
`,
    components: [
      {
        type: 'neopixel',
        name: 'NeoPixel Strip',
        pins: { din: 6 },
        config: {
          count: 8,
          brightness: 64,
          pixels: Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 })),
        },
      },
    ],
  },
  {
    id: 'dht-monitor',
    name: 'DHT Monitor',
    description: 'Read temperature & humidity from a DHT11 sensor',
    code: `// DHT Monitor — baca suhu & kelembaban dari DHT11.
// Pin data = 2.
#include <DHT.h>

#define DHTPIN 2
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(9600);
  dht.begin();
  Serial.println("DHT siap. Geser slider untuk simulasi pembacaan.");
}

void loop() {
  delay(1000);
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h)) {
    Serial.println("Gagal baca DHT!");
    return;
  }

  Serial.print("Suhu = ");
  Serial.print(t);
  Serial.print(" °C | Kelembaban = ");
  Serial.print(h);
  Serial.println(" %");
}
`,
    components: [
      {
        type: 'dht',
        name: 'DHT11 Sensor',
        pins: { signal: 2 },
        config: { kind: 'dht11', temperature: 25, humidity: 50 },
      },
    ],
  },
  {
    id: 'lcd-i2c-hello',
    name: 'LCD I2C 20x4',
    description: 'Display text on a 20x4 I2C LCD',
    code: `// LCD I2C 20x4 — Hello World
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 20, 4);

void setup() {
  lcd.init();
  lcd.backlight();

  lcd.setCursor(0, 0);
  lcd.print("=== Arduino Uno ===");
  lcd.setCursor(0, 1);
  lcd.print("LCD I2C 20x4");
  lcd.setCursor(0, 2);
  lcd.print("Simulator Mr.Merdeka");
  lcd.setCursor(0, 3);
  lcd.print("Hello, World!");
}
ai
void loop() {
  // Tidak ada apa-apa — tampilan statis
}
`,
    components: [
      {
        type: 'lcd2004',
        name: 'LCD I2C 20x4',
        pins: { sda: 18, scl: 19 },
        config: {
          rows: 4,
          cols: 20,
          buffer: ['                    ', '                    ', '                    ', '                    '],
        },
      },
    ],
  },
  {
    id: 'rfid-reader',
    name: 'RFID Reader',
    description: 'Read UID from Mifare cards via RC522',
    code: `// RFID Reader — MFRC522 + SPI.
// SS=10, SCK=13, MOSI=11, MISO=12, RST=9.
#include <SPI.h>
#include <MFRC522.h>

#define SS_PIN 10
#define RST_PIN 9

MFRC522 mfrc522(SS_PIN, RST_PIN);

void setup() {
  Serial.begin(9600);
  SPI.begin();
  mfrc522.PCD_Init();
  Serial.println("RFID siap. Pilih kartu dari dropdown untuk simulasi scan.");
  mfrc522.PCD_DumpVersionToSerial();
}

void loop() {
  if (!mfrc522.PICC_IsNewCardPresent()) {
    return;
  }
  if (!mfrc522.PICC_ReadCardSerial()) {
    return;
  }

  Serial.print("Kartu UID (hex): ");
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    Serial.print(mfrc522.uid.uidByte[i] < 0x10 ? " 0" : " ");
    Serial.print(mfrc522.uid.uidByte[i], HEX);
  }
  Serial.println();

  Serial.print("Kartu UID (dec): ");
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    Serial.print(mfrc522.uid.uidByte[i]);
    Serial.print(" ");
  }
  Serial.println();

  // Halt PICC
  mfrc522.PICC_HaltA();

  delay(1500); // hindari pembacaan double
}
`,
    components: [
      {
        type: 'rfid',
        name: 'RFID RC522',
        pins: { ss: 10, sck: 13, mosi: 11, miso: 12, rst: 9 },
        config: { cardUid: '', cardUidBytes: [] },
      },
    ],
  },
  {
    id: 'rtc-clock',
    name: 'RTC Clock',
    description: 'Display time from a DS3231 RTC module',
    code: `// RTC Clock — DS3231 via I2C (SDA=A4, SCL=A5).
#include <Wire.h>
#include "RTClib.h"

RTC_DS3231 rtc;

void setup() {
  Serial.begin(9600);
  if (!rtc.begin()) {
    Serial.println("RTC tidak ditemukan!");
    while (1);
  }
  Serial.println("RTC siap. Waktu real-time aktif.");
}

void loop() {
  DateTime now = rtc.now();

  Serial.print(now.year(), DEC);
  Serial.print('-');
  Serial.print(now.month() < 10 ? "0" : "");
  Serial.print(now.month(), DEC);
  Serial.print('-');
  Serial.print(now.day() < 10 ? "0" : "");
  Serial.print(now.day(), DEC);
  Serial.print(' ');
  Serial.print(now.hour() < 10 ? "0" : "");
  Serial.print(now.hour(), DEC);
  Serial.print(':');
  Serial.print(now.minute() < 10 ? "0" : "");
  Serial.print(now.minute(), DEC);
  Serial.print(':');
  Serial.print(now.second() < 10 ? "0" : "");
  Serial.print(now.second(), DEC);
  Serial.println();

  delay(1000);
}
`,
    components: [
      {
        type: 'rtc',
        name: 'RTC DS3231',
        pins: { sda: 18, scl: 19 },
        config: { offsetMs: 0 },
      },
    ],
  },
  {
    id: 'oled-hello',
    name: 'OLED Hello',
    description: 'Display text on a 128x64 OLED via I2C',
    code: `// OLED SSD1306 128x64 — Hello World via I2C
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();

  display.setTextSize(2);
  display.setTextColor(WHITE);
  display.setCursor(0, 0);
  display.println("Hello!");
  display.println("Arduino");

  display.setTextSize(1);
  display.setCursor(0, 40);
  display.println("Simulator Mr.M");

  display.display();
}

void loop() {
  // Tidak ada apa-apa — tampilan statis
}
`,
    components: [
      {
        type: 'oled',
        name: 'OLED SSD1306',
        pins: { sda: 18, scl: 19 },
        config: { width: 128, height: 64, commands: [], cursorX: 0, cursorY: 0, textSize: 1, textColor: 1, textWrap: true },
      },
    ],
  },
  {
    id: 'oled-shapes',
    name: 'OLED Shapes',
    description: 'Draw shapes (lines, rectangles, circles) on OLED',
    code: `// OLED Shapes — gambar primitif di OLED SSD1306
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();

  // Draw a frame border
  display.drawRect(0, 0, 128, 64, WHITE);

  // Diagonal line
  display.drawLine(0, 0, 127, 63, WHITE);
  display.drawLine(127, 0, 0, 63, WHITE);

  // Filled circle in center
  display.fillCircle(64, 32, 12, WHITE);

  // Outline rectangle
  display.drawRect(10, 10, 20, 15, WHITE);
  display.drawRect(98, 39, 20, 15, WHITE);

  // Text label
  display.setTextSize(1);
  display.setTextColor(WHITE);
  display.setCursor(35, 5);
  display.print("OLED 128x64");

  display.display();
}

void loop() {}
`,
    components: [
      {
        type: 'oled',
        name: 'OLED SSD1306',
        pins: { sda: 18, scl: 19 },
        config: { width: 128, height: 64, commands: [], cursorX: 0, cursorY: 0, textSize: 1, textColor: 1, textWrap: true },
      },
    ],
  },
  {
    id: 'rotary-counter',
    name: 'Rotary Counter',
    description: 'Read rotary encoder direction via CLK/DT polling',
    code: `// Rotary Encoder (KY-040) — baca arah & posisi
// CLK=2, DT=3, SW=4 (push button)

#define CLK 2
#define DT 3
#define SW 4

int counter = 0;
int currentStateCLK;
int lastStateCLK;
String lastDir = "";

void setup() {
  pinMode(CLK, INPUT);
  pinMode(DT, INPUT);
  pinMode(SW, INPUT_PULLUP);
  Serial.begin(9600);
  lastStateCLK = digitalRead(CLK);
  Serial.println("Rotary siap. Klik CW/CCW pada visual.");
}

void loop() {
  // Read CLK
  currentStateCLK = digitalRead(CLK);
  if (currentStateCLK != lastStateCLK && currentStateCLK == 1) {
    // CLK transitioned LOW→HIGH
    if (digitalRead(DT) != currentStateCLK) {
      counter--;
      lastDir = "CCW";
    } else {
      counter++;
      lastDir = "CW";
    }
    Serial.print("Position: ");
    Serial.print(counter);
    Serial.print(" (");
    Serial.print(lastDir);
    Serial.println(")");
  }
  lastStateCLK = currentStateCLK;

  // Read SW (button)
  int btnState = digitalRead(SW);
  if (btnState == LOW) {
    Serial.println("Button pressed!");
    delay(300); // debounce
  }
}
`,
    components: [
      {
        type: 'rotary',
        name: 'Rotary Encoder',
        pins: { clk: 2, dt: 3, sw: 4 },
        config: { position: 0, lastClickDirection: null, phase: 0 },
      },
    ],
  },
  {
    id: 'joystick-monitor',
    name: 'Joystick Monitor',
    description: 'Read analog X/Y and button from KY-023 joystick',
    code: `// Joystick Analog (KY-023) — baca posisi X/Y & tombol
// VRx=A0, VRy=A1, SW=2 (push button)

#define VRX A0
#define VRY A1
#define SW 2

void setup() {
  pinMode(SW, INPUT_PULLUP);
  Serial.begin(9600);
  Serial.println("Joystick siap. Drag thumbstick pada visual!");
}

void loop() {
  int x = analogRead(VRX);
  int y = analogRead(VRY);
  int btn = digitalRead(SW);

  Serial.print("X=");
  Serial.print(x);
  Serial.print("  Y=");
  Serial.print(y);
  Serial.print("  Button=");
  Serial.println(btn == LOW ? "PRESSED" : "released");
  delay(200);
}
`,
    components: [
      {
        type: 'joystick',
        name: 'Joystick',
        pins: { vrx: 14, vry: 15, sw: 2 },
        config: { x: 0, y: 0, pressed: false },
      },
    ],
  },
  {
    id: 'traffic-cycle',
    name: 'Traffic Light',
    description: 'Cycle red→green→yellow traffic light pattern',
    code: `// Traffic Light — cycle merah→hijau→kuning
// Red=10, Yellow=9, Green=8

#define RED 10
#define YELLOW 9
#define GREEN 8

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Traffic light siap.");
}

void allOff() {
  digitalWrite(RED, LOW);
  digitalWrite(YELLOW, LOW);
  digitalWrite(GREEN, LOW);
}

void loop() {
  // Red
  allOff();
  digitalWrite(RED, HIGH);
  Serial.println("RED — berhenti");
  delay(3000);

  // Green
  allOff();
  digitalWrite(GREEN, HIGH);
  Serial.println("GREEN — jalan");
  delay(3000);

  // Yellow
  allOff();
  digitalWrite(YELLOW, HIGH);
  Serial.println("YELLOW — siap-siap");
  delay(1500);
}
`,
    components: [
      {
        type: 'trafficlight',
        name: 'Traffic Light',
        pins: { red: 10, yellow: 9, green: 8 },
        config: { activeColor: 'off' },
      },
    ],
  },
  {
    id: 'nema17-sweep',
    name: 'NEMA17 Sweep',
    description: 'Sweep a NEMA17 stepper via A4988 driver',
    code: `// NEMA17 + A4988 — sweep 1 putaran CW lalu CCW
// STEP=3, DIR=4, ENABLE=5 (LOW = enabled)
// NEMA17 = 200 steps/rev, 1.8° per step

#define STEP 3
#define DIR 4
#define ENABLE 5

void setup() {
  pinMode(STEP, OUTPUT);
  pinMode(DIR, OUTPUT);
  pinMode(ENABLE, OUTPUT);
  digitalWrite(ENABLE, LOW); // enable motor
  Serial.begin(9600);
  Serial.println("NEMA17 siap.");
}

void step(int count, bool dir) {
  digitalWrite(DIR, dir ? HIGH : LOW);
  for (int i = 0; i < count; i++) {
    digitalWrite(STEP, HIGH);
    delayMicroseconds(800);
    digitalWrite(STEP, LOW);
    delayMicroseconds(800);
  }
}

void loop() {
  Serial.println("Rotasi CW 1 putaran penuh (200 steps)...");
  step(200, true); // CW
  delay(500);

  Serial.println("Rotasi CCW 1 putaran penuh...");
  step(200, false); // CCW
  delay(500);
}
`,
    components: [
      {
        type: 'nema17',
        name: 'NEMA17 Stepper',
        pins: { step: 3, dir: 4, enable: 5 },
        config: { stepCount: 0, angle: 0, enabled: false, stepsPerRev: 200, lastStepPinValue: 0 },
      },
    ],
  },
];

export const DEFAULT_CODE = EXAMPLES[0].code;
