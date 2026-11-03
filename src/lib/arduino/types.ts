// Arduino Uno simulator shared types

export type PinMode = 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP' | null;

export type PinName = number; // 0-13 digital, 14-19 analog (A0-A5 internally)

export interface PinState {
  mode: PinMode;
  digitalValue: 0 | 1;
  pwmValue: number; // 0-255, only meaningful on PWM pins
  analogValue: number; // 0-1023, only meaningful on analog pins
  // external input value coming from virtual components (e.g., button state, pot value)
  externalDigital: 0 | 1;
  externalAnalog: number;
}

export type ComponentType =
  | 'led'
  | 'rgb'
  | 'button'
  | 'potentiometer'
  | 'servo'
  | 'buzzer'
  | 'lcd1602'
  | 'segment'
  | 'ultrasonic'
  | 'ldr'
  | 'tempsensor'
  | 'relay'
  | 'dcmotor'
  | 'pir'
  | 'keypad'
  | 'stepper'
  | 'neopixel'
  | 'dht'
  | 'lcd2004'
  | 'rfid'
  | 'rtc'
  | 'oled'
  | 'rotary'
  | 'joystick'
  | 'trafficlight'
  | 'nema17';

export interface BaseComponent {
  id: string;
  type: ComponentType;
  name: string;
  pins: Record<string, number>; // role -> pin number
  config?: Record<string, unknown>;
}

export interface LedState extends BaseComponent {
  type: 'led';
  pins: { anode: number };
  config?: { color: string };
}

export interface RgbState extends BaseComponent {
  type: 'rgb';
  pins: { r: number; g: number; b: number };
  config?: { commonAnode: boolean };
}

export interface ButtonState extends BaseComponent {
  type: 'button';
  pins: { signal: number };
  config?: { usePullup: boolean };
}

export interface PotentiometerState extends BaseComponent {
  type: 'potentiometer';
  pins: { wiper: number };
}

export interface ServoState extends BaseComponent {
  type: 'servo';
  pins: { signal: number };
  config?: { attached: boolean; min: number; max: number };
}

export interface BuzzerState extends BaseComponent {
  type: 'buzzer';
  pins: { signal: number };
}

export interface LcdState extends BaseComponent {
  type: 'lcd1602';
  pins: { rs: number; e: number; d4: number; d5: number; d6: number; d7: number };
  config?: { rows: number; cols: number };
}

export interface SegmentState extends BaseComponent {
  type: 'segment';
  pins: {
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
    g: number;
    dp?: number;
  };
  config?: { commonAnode: boolean };
}

export interface UltrasonicState extends BaseComponent {
  type: 'ultrasonic';
  pins: { trigger: number; echo: number };
}

export interface LdrState extends BaseComponent {
  type: 'ldr';
  pins: { signal: number };
}

export interface TempSensorState extends BaseComponent {
  type: 'tempsensor';
  pins: { signal: number };
  config?: { kind: 'lm35' | 'tmp36' | 'dht11' };
}

export interface RelayState extends BaseComponent {
  type: 'relay';
  pins: { signal: number };
  config?: { energized?: boolean; trigger?: 'HIGH' | 'LOW' };
}

export interface DcMotorState extends BaseComponent {
  type: 'dcmotor';
  // Single-pin: just `enable` (PWM controls speed, forward only).
  // L298N: `enable` (PWM speed), `in1`, `in2` (direction).
  pins: { enable: number; in1?: number; in2?: number };
  config?: { speed?: number; direction?: number; rpm?: number };
}

export interface PirState extends BaseComponent {
  type: 'pir';
  pins: { signal: number };
  config?: { motionDetected?: boolean };
}

export interface KeypadState extends BaseComponent {
  type: 'keypad';
  pins: {
    row1: number;
    row2: number;
    row3: number;
    row4: number;
    col1: number;
    col2: number;
    col3: number;
    col4: number;
  };
  config?: {
    rows: number;
    cols: number;
    keys: string[];
    queue: string[];
    lastPressed?: string;
  };
}

export interface StepperState extends BaseComponent {
  type: 'stepper';
  // 4 pins for ULN2003 driver: IN1, IN2, IN3, IN4
  pins: { in1: number; in2: number; in3: number; in4: number };
  config?: {
    stepsPerRev: number;
    rpm: number;
    stepCount: number; // cumulative position (signed)
    angle: number; // current angle (0-359.99)
  };
}

export interface NeoPixelState extends BaseComponent {
  type: 'neopixel';
  pins: { din: number };
  config?: {
    count: number;
    brightness: number; // 0-255
    pixels: Array<{ r: number; g: number; b: number }>;
  };
}

export interface DhtState extends BaseComponent {
  type: 'dht';
  pins: { signal: number };
  config?: {
    kind: 'dht11' | 'dht22' | 'dht21';
    temperature: number; // °C
    humidity: number; // %
  };
}

export interface Lcd2004State extends BaseComponent {
  type: 'lcd2004';
  // I2C: SDA=A4, SCL=A5 on Uno
  pins: { sda: number; scl: number };
  config?: {
    rows: number;
    cols: number;
    buffer: string[];
  };
}

export interface RfidState extends BaseComponent {
  type: 'rfid';
  // SPI: SS/SDA, SCK, MOSI, MISO, RST
  pins: {
    ss: number;
    sck: number;
    mosi: number;
    miso: number;
    rst: number;
  };
  config?: {
    cardUid: string; // empty = no card present
    cardUidBytes: number[]; // raw bytes
  };
}

export interface RtcState extends BaseComponent {
  type: 'rtc';
  // I2C: SDA=A4, SCL=A5 on Uno
  pins: { sda: number; scl: number };
  config?: {
    offsetMs: number; // offset from system time, so user can adjust
  };
}

// OLED draw command (sent from proxy to visual via component.config)
export type OLEDDrawCommand =
  | { type: 'clear' }
  | { type: 'text'; x: number; y: number; text: string; size: number; color: number }
  | { type: 'pixel'; x: number; y: number; color: number }
  | { type: 'line'; x0: number; y0: number; x1: number; y1: number; color: number }
  | { type: 'rect'; x: number; y: number; w: number; h: number; color: number; filled: boolean }
  | { type: 'roundRect'; x: number; y: number; w: number; h: number; r: number; color: number; filled: boolean }
  | { type: 'circle'; x: number; y: number; r: number; color: number; filled: boolean }
  | { type: 'triangle'; x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; color: number; filled: boolean }
  | { type: 'bitmap'; x: number; y: number; w: number; h: number; data: number[]; color: number };

export interface OLEDState extends BaseComponent {
  type: 'oled';
  // I2C: SDA=A4, SCL=A5 on Uno
  pins: { sda: number; scl: number };
  config?: {
    width: number;
    height: number;
    commands: OLEDDrawCommand[];
    // Cursor for text rendering (tracked across calls until clearDisplay)
    cursorX: number;
    cursorY: number;
    textSize: number;
    textColor: number;
    textWrap: boolean;
  };
}

export interface RotaryState extends BaseComponent {
  type: 'rotary';
  // 3 pins: CLK, DT, SW (button)
  pins: { clk: number; dt: number; sw: number };
  config?: {
    position: number; // signed integer position
    lastClickDirection: 'CW' | 'CCW' | null;
    // Phase index (0-3) for state machine, cycling through encoder states
    phase: number;
  };
}

export interface JoystickState extends BaseComponent {
  type: 'joystick';
  // 5 pins: VRx (analog X), VRy (analog Y), SW (digital button)
  pins: { vrx: number; vry: number; sw: number };
  config?: {
    x: number; // -100 to 100 (percent)
    y: number; // -100 to 100 (percent)
    pressed: boolean;
  };
}

export interface TrafficLightState extends BaseComponent {
  type: 'trafficlight';
  // 3 pins: red, yellow, green
  pins: { red: number; yellow: number; green: number };
  config?: {
    activeColor: 'red' | 'yellow' | 'green' | 'off';
  };
}

export interface Nema17State extends BaseComponent {
  type: 'nema17';
  // 3 pins: STEP, DIR, ENABLE
  pins: { step: number; dir: number; enable: number };
  config?: {
    stepCount: number; // cumulative steps (signed)
    angle: number; // current angle (0-359.99)
    enabled: boolean;
    stepsPerRev: number; // NEMA17 default 200 steps/rev
    lastStepPinValue: 0 | 1; // for rising-edge detection
  };
}

export type AnyComponent =
  | LedState
  | RgbState
  | ButtonState
  | PotentiometerState
  | ServoState
  | BuzzerState
  | LcdState
  | SegmentState
  | UltrasonicState
  | LdrState
  | TempSensorState
  | RelayState
  | DcMotorState
  | PirState
  | KeypadState
  | StepperState
  | NeoPixelState
  | DhtState
  | Lcd2004State
  | RfidState
  | RtcState
  | OLEDState
  | RotaryState
  | JoystickState
  | TrafficLightState
  | Nema17State;

export interface SerialLine {
  id: number;
  text: string;
  newline: boolean;
  timestamp: number;
}

export interface SimulatorStatus {
  state: 'idle' | 'running' | 'paused' | 'error' | 'compiled';
  error?: string;
  line?: number;
}

export interface SimSnapshot {
  pins: PinState[];
  components: AnyComponent[];
  serial: SerialLine[];
  millis: number;
  serialInput: string;
  status: SimulatorStatus;
  speed: number;
  loopCount: number;
}
