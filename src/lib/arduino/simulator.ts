// Arduino Uno simulator engine
// Provides Arduino API implementations and runs the transpiled sketch.

import type {
  AnyComponent,
  PinState,
  SerialLine,
  SimulatorStatus,
} from './types';

export const TOTAL_PINS = 20; // 0-13 digital, 14-19 analog (A0-A5 internally)
export const PWM_PINS = new Set([3, 5, 6, 9, 10, 11]);

let serialId = 1;

export interface SimulatorOptions {
  onPinUpdate: () => void;
  onSerial: () => void;
  onStatus: (status: SimulatorStatus) => void;
  onMillis: (ms: number) => void;
  onLoop: (count: number) => void;
  getComponents: () => AnyComponent[];
}

export class Simulator {
  pins: PinState[] = [];
  serial: SerialLine[] = [];
  serialInputBuffer: string[] = [];
  serialInputPending = '';
  serialBaud = 9600;
  millis_ = 0;
  micros_ = 0;
  speed = 1;
  running = false;
  paused = false;
  status: SimulatorStatus = { state: 'idle' };
  loopCount = 0;
  randomState = 12345;
  startedAtReal = 0;

  // LCD proxies track state per-instance
  private lcds = new Map<string, LcdProxy>();
  private servos = new Map<string, ServoProxy>();
  private serialPorts = new Map<string, SerialProxy>();
  private keypads = new Map<string, KeypadProxy>();
  private steppers = new Map<string, StepperProxy>();
  private neoPixels = new Map<string, NeoPixelProxy>();
  private dhts = new Map<string, DhtProxy>();
  private lcdI2Cs = new Map<string, LCDI2CProxy>();
  private rfids = new Map<string, RFIDProxy>();
  private rtcs = new Map<string, RTCProxy>();
  private oleds = new Map<string, OLEDProxy>();
  private wireProxy = new WireProxy();
  private spiProxy = new SPIProxy();

  // For pulseIn (ultrasonic)
  private ultrasonicEchoEnd = 0;

  private opts: SimulatorOptions;
  private lastPinNotify = 0;
  private lastSerialFlush = 0;
  private pendingSerialFlush: any = null;
  private pendingPinNotify: any = null;
  private abortError: string | null = null;

  constructor(opts: SimulatorOptions) {
    this.opts = opts;
    this.reset();
  }

  reset() {
    this.stop();
    this.pins = Array.from({ length: TOTAL_PINS }, () => ({
      mode: null as PinState['mode'],
      digitalValue: 0 as 0 | 1,
      pwmValue: 0,
      analogValue: 0,
      externalDigital: 0 as 0 | 1,
      externalAnalog: 0,
    }));
    this.serial = [];
    this.serialInputBuffer = [];
    this.serialInputPending = '';
    this.millis_ = 0;
    this.micros_ = 0;
    this.loopCount = 0;
    this.status = { state: 'idle' };
    this.abortError = null;
    this.opts.onStatus(this.status);
    this.opts.onSerial();
    this.notifyPins();
  }

  setSpeed(s: number) {
    this.speed = s;
  }

  setSerialInput(text: string) {
    this.serialInputPending = text;
  }

  notifyPins() {
    const now = performance.now();
    if (now - this.lastPinNotify > 16) {
      this.lastPinNotify = now;
      this.opts.onPinUpdate();
    } else if (!this.pendingPinNotify) {
      // Schedule a deferred flush so updates that happen in quick succession aren't lost.
      this.pendingPinNotify = setTimeout(() => {
        this.pendingPinNotify = null;
        this.lastPinNotify = performance.now();
        this.opts.onPinUpdate();
      }, 20);
    }
  }

  flushSerial() {
    const now = performance.now();
    if (now - this.lastSerialFlush > 16) {
      this.lastSerialFlush = now;
      this.opts.onSerial();
    } else if (!this.pendingSerialFlush) {
      // Schedule a deferred flush so rapid-fire serial writes aren't lost.
      this.pendingSerialFlush = setTimeout(() => {
        this.pendingSerialFlush = null;
        this.lastSerialFlush = performance.now();
        this.opts.onSerial();
      }, 20);
    }
  }

  setStatus(state: SimulatorStatus) {
    this.status = state;
    this.opts.onStatus(state);
  }

  // ===== Pin API =====
  pinMode(pin: number, mode: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    let m: PinState['mode'] = null;
    if (mode === 0) m = 'INPUT';
    else if (mode === 1) m = 'OUTPUT';
    else if (mode === 2) m = 'INPUT_PULLUP';
    this.pins[pin].mode = m;
    if (m === 'INPUT_PULLUP') {
      this.pins[pin].digitalValue = 1;
    } else if (m === 'INPUT') {
      this.pins[pin].digitalValue = this.pins[pin].externalDigital;
    } else if (m === 'OUTPUT') {
      this.pins[pin].digitalValue = 0;
    }
    this.notifyPins();
  }

  digitalWrite(pin: number, value: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    const prevValue = this.pins[pin].digitalValue;
    const newValue = value ? 1 : 0;
    this.pins[pin].digitalValue = newValue;
    this.pins[pin].pwmValue = value ? 255 : 0;

    // Detect rising edge for NEMA17 stepper STEP pin
    if (prevValue === 0 && newValue === 1) {
      this.handleNema17StepRisingEdge(pin);
    }

    this.notifyPins();
  }

  // Called when a pin transitions LOW→HIGH (rising edge).
  // Checks if any NEMA17 component uses this pin as STEP. If so, increments its step counter.
  private handleNema17StepRisingEdge(stepPin: number) {
    const comps = this.opts.getComponents();
    const nema = comps.find((c) => c.type === 'nema17' && (c as any).pins.step === stepPin);
    if (!nema) return;
    // Read the DIR pin to determine direction
    const dirPin = (nema as any).pins.dir;
    const enablePin = (nema as any).pins.enable;
    // Check if motor is enabled (ENABLE pin LOW = enabled, HIGH = disabled — A4988 logic)
    const enabled = this.pins[enablePin]?.digitalValue === 0;
    if (!enabled) return;
    const dir = this.pins[dirPin]?.digitalValue ?? 0;
    const cfg = (nema as any).config ?? {};
    const stepsPerRev = typeof cfg.stepsPerRev === 'number' ? cfg.stepsPerRev : 200;
    let stepCount = typeof cfg.stepCount === 'number' ? cfg.stepCount : 0;
    stepCount += dir ? 1 : -1;
    // IMPORTANT: don't normalize angle to 0-360 — let it grow unbounded.
    // Wrapping causes CSS rotate() to animate backwards from 360→0, creating wobble.
    const angle = (stepCount / stepsPerRev) * 360;
    (nema as any).config = {
      ...(nema as any).config,
      stepCount,
      angle,
      enabled: true,
      lastStepPinValue: 1,
    };
  }

  digitalRead(pin: number): 0 | 1 {
    if (pin < 0 || pin >= TOTAL_PINS) return 0;
    const p = this.pins[pin];
    if (p.mode === 'OUTPUT') return p.digitalValue;
    // Use externalDigital as input (from virtual components)
    return p.externalDigital;
  }

  analogWrite(pin: number, value: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    this.pins[pin].pwmValue = Math.max(0, Math.min(255, Math.round(value)));
    this.pins[pin].digitalValue = this.pins[pin].pwmValue > 0 ? 1 : 0;
    this.notifyPins();
  }

  analogRead(pin: number): number {
    // A0-A5 → 14-19
    let p = pin;
    if (p >= 0 && p <= 5) {
      // caller passed A0..A5 index → mapped to 14..19? No: transpiler already converted A0=14, A1=15, ...
      // So pin is already the raw number
    }
    if (p < 0 || p >= TOTAL_PINS) return 0;
    return this.pins[p].externalAnalog;
  }

  // ===== Time API =====
  // millis()/micros() are derived from real elapsed time (scaled by speed),
  // so they advance even when user code doesn't call delay().
  async delay(ms: number) {
    if (!this.running) return;
    const realMs = Math.max(0, ms / this.speed);
    // Virtual time advances naturally with real time; just notify the UI.
    this.opts.onMillis(this.millis());
    if (ms > 0) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          resolve();
        }, realMs);
        // store cancel token? we don't need to; user can stop via running flag
      });
    }
  }

  async delayMicroseconds(us: number) {
    if (!this.running) return;
    const realMs = Math.max(0, us / 1000 / this.speed);
    if (realMs > 0.5) {
      await new Promise<void>((r) => setTimeout(r, realMs));
    }
  }

  async delayNS(ns: number) {
    await this.delayMicroseconds(ns / 1000);
  }

  async yield() {
    await new Promise<void>((r) => setTimeout(r, 0));
  }

  millis(): number {
    if (this.startedAtReal === 0) return 0;
    const realElapsed = performance.now() - this.startedAtReal;
    return Math.floor(realElapsed * this.speed);
  }

  micros(): number {
    return this.millis() * 1000;
  }

  // ===== Math helpers =====
  sq(x: number) {
    return x * x;
  }
  radians(deg: number) {
    return (deg * Math.PI) / 180;
  }
  degrees(rad: number) {
    return (rad * 180) / Math.PI;
  }
  map(val: number, fromLow: number, fromHigh: number, toLow: number, toHigh: number) {
    if (fromHigh === fromLow) return toLow;
    return ((val - fromLow) * (toHigh - toLow)) / (fromHigh - fromLow) + toLow;
  }
  constrain(val: number, lo: number, hi: number) {
    return Math.max(lo, Math.min(hi, val));
  }
  random(minOrMax: number, max?: number) {
    let lo: number, hi: number;
    if (max === undefined) {
      hi = minOrMax;
      lo = 0;
    } else {
      lo = minOrMax;
      hi = max;
    }
    const range = hi - lo;
    if (range <= 0) return lo;
    this.randomState = (this.randomState * 1103515245 + 12345) & 0x7fffffff;
    const r = this.randomState / 0x7fffffff;
    return lo + Math.floor(r * range);
  }
  randomSeed(seed: number) {
    this.randomState = Math.abs(Math.floor(seed)) || 1;
  }

  // ===== Bit ops =====
  bit(n: number) {
    return 1 << n;
  }
  bitRead(x: number, n: number) {
    return (x >> n) & 1;
  }
  bitSet(x: number, n: number) {
    return x | (1 << n);
  }
  bitClear(x: number, n: number) {
    return x & ~(1 << n);
  }
  bitWrite(x: number, n: number, b: number) {
    return b ? this.bitSet(x, n) : this.bitClear(x, n);
  }
  lowByte(x: number) {
    return x & 0xff;
  }
  highByte(x: number) {
    return (x >> 8) & 0xff;
  }

  // ===== Tone =====
  tone(pin: number, freq: number, duration?: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    this.pins[pin].pwmValue = 255;
    this.pins[pin].digitalValue = 1;
    // Try to find a buzzer component on this pin
    const comps = this.opts.getComponents();
    const buzzer = comps.find((c) => c.type === 'buzzer' && c.pins.signal === pin);
    if (buzzer) {
      (buzzer as any).config = { ...(buzzer as any).config, freq, duration, playing: true };
    }
    this.notifyPins();
  }
  noTone(pin: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    const comps = this.opts.getComponents();
    const buzzer = comps.find((c) => c.type === 'buzzer' && c.pins.signal === pin);
    if (buzzer) {
      (buzzer as any).config = { ...(buzzer as any).config, freq: 0, duration: 0, playing: false };
    }
    this.pins[pin].pwmValue = 0;
    this.pins[pin].digitalValue = 0;
    this.notifyPins();
  }

  // ===== pulseIn (for ultrasonic) =====
  pulseIn(pin: number, value: 0 | 1, _timeout = 1000000): number {
    // For ultrasonic: the user sets a distance via component; we compute echo microseconds
    // Find an ultrasonic component whose echo pin is `pin`
    const comps = this.opts.getComponents();
    const ultra = comps.find((c) => c.type === 'ultrasonic' && c.pins.echo === pin);
    if (ultra) {
      // distance (cm) configured in component.config.distance
      const dist = ((ultra as any).config?.distance as number) ?? 100;
      // microseconds = dist * 58 (sound speed 340 m/s => 29 us/cm one-way, 58 us/cm round-trip)
      return Math.max(0, Math.round(dist * 58));
    }
    // generic: read current pin value
    return 0;
  }
  pulseInLong(pin: number, value: 0 | 1, timeout = 1000000) {
    return this.pulseIn(pin, value, timeout);
  }

  // ===== Interrupts — soft no-ops =====
  attachInterrupt(_pin: number, _isr: () => void, _mode: number) {
    // soft-ignore
  }
  detachInterrupt(_pin: number) {}
  noInterrupts() {}
  interrupts() {}
  digitalPinToInterrupt(_pin: number) {
    return -1;
  }

  shiftIn(_dataPin: number, _clockPin: number, _bitOrder: number) {
    return 0;
  }
  shiftOut(_dataPin: number, _clockPin: number, _bitOrder: number, _value: number) {}

  // ===== Serial =====
  serialBegin(baud: number) {
    this.serialBaud = baud;
  }
  serialEnd() {}
  serialAvailable() {
    return this.serialInputPending.length;
  }
  serialRead() {
    if (this.serialInputPending.length === 0) return -1;
    const code = this.serialInputPending.charCodeAt(0);
    this.serialInputPending = this.serialInputPending.slice(1);
    return code;
  }
  serialPeek() {
    if (this.serialInputPending.length === 0) return -1;
    return this.serialInputPending.charCodeAt(0);
  }
  serialReadBytes(length: number) {
    const s = this.serialInputPending.slice(0, length);
    this.serialInputPending = this.serialInputPending.slice(length);
    return Array.from(s).map((c) => c.charCodeAt(0));
  }
  serialReadBytesUntil(terminator: number, _length: number) {
    const term = String.fromCharCode(terminator);
    const idx = this.serialInputPending.indexOf(term);
    if (idx === -1) {
      const s = this.serialInputPending;
      this.serialInputPending = '';
      return Array.from(s).map((c) => c.charCodeAt(0));
    }
    const s = this.serialInputPending.slice(0, idx + 1);
    this.serialInputPending = this.serialInputPending.slice(idx + 1);
    return Array.from(s).map((c) => c.charCodeAt(0));
  }
  serialReadString() {
    const s = this.serialInputPending;
    this.serialInputPending = '';
    return s;
  }
  serialReadStringUntil(terminator: string) {
    const idx = this.serialInputPending.indexOf(terminator);
    if (idx === -1) {
      const s = this.serialInputPending;
      this.serialInputPending = '';
      return s;
    }
    const s = this.serialInputPending.slice(0, idx);
    this.serialInputPending = this.serialInputPending.slice(idx + terminator.length);
    return s;
  }
  serialParseInt() {
    const m = this.serialInputPending.match(/-?\d+/);
    if (!m) return 0;
    this.serialInputPending = this.serialInputPending.slice(m.index! + m[0].length);
    return parseInt(m[0], 10);
  }
  serialParseFloat() {
    const m = this.serialInputPending.match(/-?\d*\.?\d+/);
    if (!m) return 0;
    this.serialInputPending = this.serialInputPending.slice(m.index! + m[0].length);
    return parseFloat(m[0]);
  }
  serialFind(_target: string) {
    return false;
  }
  serialFlush() {}
  serialSetTimeout(_ms: number) {}
  serialWrite(b: number | string | number[]) {
    let s: string;
    if (typeof b === 'string') s = b;
    else if (Array.isArray(b)) s = b.map((c) => String.fromCharCode(c)).join('');
    else s = String.fromCharCode(b);
    this.appendSerial(s, false);
  }
  serialPrint(value: any, format?: any) {
    const s = this.formatSerial(value, format, false);
    this.appendSerial(s, false);
  }
  serialPrintln(value?: any, format?: any) {
    if (value === undefined) {
      // Serial.println() with no args = just a newline.
      // Don't push text='\n' with newline=true (would render as '\n\n').
      // Instead push text='' with newline=true (renders as just '\n').
      this.appendSerial('', true);
      return;
    }
    const s = this.formatSerial(value, format, true);
    this.appendSerial(s, true);
  }
  private formatSerial(value: any, format: any, _nl: boolean): string {
    if (typeof value === 'number') {
      if (Number.isInteger(value)) {
        if (format === 2) return value.toString(2); // BIN
        if (format === 8) return value.toString(8); // OCT
        if (format === 16) return value.toString(16).toUpperCase(); // HEX
        if (typeof format === 'number' && format !== 10) {
          // decimal places for float-style — but value is int, ignore
          return value.toString(10);
        }
        return value.toString(10);
      }
      const decimals = typeof format === 'number' ? format : 2;
      return value.toFixed(decimals);
    }
    if (typeof value === 'string') return value;
    if (value === null || value === undefined) return '';
    return String(value);
  }
  private appendSerial(s: string, newline: boolean) {
    const line: SerialLine = {
      id: serialId++,
      text: s,
      newline,
      timestamp: Date.now(),
    };
    this.serial.push(line);
    if (this.serial.length > 2000) {
      this.serial.splice(0, this.serial.length - 2000);
    }
    this.flushSerial();
  }

  // ===== Servo factory =====
  createServo() {
    const id = `servo_${this.servos.size + 1}`;
    const proxy = new ServoProxy(this, id);
    this.servos.set(id, proxy);
    return proxy;
  }

  createLCD(rs: number, en: number, d4: number, d5: number, d6: number, d7: number) {
    const id = `lcd_${this.lcds.size + 1}`;
    const proxy = new LcdProxy(this, id, rs, en, d4, d5, d6, d7);
    this.lcds.set(id, proxy);
    // register as a component so UI shows it
    return proxy;
  }

  createSerialPort(_rx: number, _tx: number) {
    const id = `serial_${this.serialPorts.size + 1}`;
    const proxy = new SerialProxy(this, id);
    this.serialPorts.set(id, proxy);
    return proxy;
  }

  // ===== Keypad factory =====
  createKeypad(keymap: any, rowPins: number[], colPins: number[], rows: number, cols: number) {
    const id = `keypad_${this.keypads.size + 1}`;
    const proxy = new KeypadProxy(this, id, keymap, rowPins, colPins, rows, cols);
    this.keypads.set(id, proxy);
    // Initialize the keypad component (if present) with keymap info
    const comps = this.opts.getComponents();
    const keypad = comps.find((c) => c.type === 'keypad');
    if (keypad) {
      // Flatten the 2D keymap into a 1D array for display
      let flatKeys: string[] = [];
      if (Array.isArray(keymap)) {
        if (Array.isArray(keymap[0])) {
          // 2D: flatten
          for (const row of keymap) {
            for (const k of row) flatKeys.push(String(k));
          }
        } else {
          // Already 1D
          flatKeys = keymap.map((k: any) => String(k));
        }
      }
      (keypad as any).config = {
        ...(keypad as any).config,
        rows,
        cols,
        keys: flatKeys,
        queue: [],
      };
    }
    return proxy;
  }

  get wire() {
    return this.wireProxy;
  }

  get spi() {
    return this.spiProxy;
  }

  // ===== Stepper factory =====
  createStepper(stepsPerRev: number, pin1: number, pin2: number, pin3?: number, pin4?: number) {
    const id = `stepper_${this.steppers.size + 1}`;
    const proxy = new StepperProxy(this, id, stepsPerRev, pin1, pin2, pin3, pin4);
    this.steppers.set(id, proxy);
    return proxy;
  }

  // ===== NeoPixel factory =====
  createNeoPixel(count: number, pin: number, _type?: number) {
    const id = `neopixel_${this.neoPixels.size + 1}`;
    const proxy = new NeoPixelProxy(this, id, count, pin);
    this.neoPixels.set(id, proxy);
    return proxy;
  }

  // ===== DHT factory =====
  createDHT(pin: number, kind: any) {
    const id = `dht_${this.dhts.size + 1}`;
    const proxy = new DhtProxy(this, id, pin, kind);
    this.dhts.set(id, proxy);
    return proxy;
  }

  // ===== LCD I2C factory =====
  createLCDI2C(addr: number, cols: number, rows: number) {
    const id = `lcdi2c_${this.lcdI2Cs.size + 1}`;
    const proxy = new LCDI2CProxy(this, id, addr, cols, rows);
    this.lcdI2Cs.set(id, proxy);
    return proxy;
  }

  // ===== RFID (MFRC522) factory =====
  createRFID(ssPin: number, rstPin: number) {
    const id = `rfid_${this.rfids.size + 1}`;
    const proxy = new RFIDProxy(this, id, ssPin, rstPin);
    this.rfids.set(id, proxy);
    return proxy;
  }

  // ===== RTC (DS3231/DS1307) factory =====
  createRTC() {
    const id = `rtc_${this.rtcs.size + 1}`;
    const proxy = new RTCProxy(this, id);
    this.rtcs.set(id, proxy);
    return proxy;
  }

  // ===== OLED (SSD1306 via I2C) factory =====
  createOLED(width: number, height: number, _wire?: any, _reset?: number) {
    const id = `oled_${this.oleds.size + 1}`;
    const w = typeof width === 'number' && width > 0 ? width : 128;
    const h = typeof height === 'number' && height > 0 ? height : 64;
    const proxy = new OLEDProxy(this, id, w, h);
    this.oleds.set(id, proxy);
    return proxy;
  }

  // ===== Run/Stop =====
  stop() {
    this.running = false;
    this.paused = false;
  }

  async run(compiledCode: string): Promise<void> {
    this.running = true;
    this.paused = false;
    this.abortError = null;
    this.startedAtReal = performance.now();

    let setupFn: (() => Promise<void>) | null = null;
    let loopFn: (() => Promise<void>) | null = null;

    try {
      const factory = new Function(
        '__sim',
        '"use strict";\n' +
          compiledCode +
          '\nreturn { setup: typeof setup !== "undefined" ? setup : null, loop: typeof loop !== "undefined" ? loop : null };'
      );
      const result = factory(this);
      setupFn = result.setup as (() => Promise<void>) | null;
      loopFn = result.loop as (() => Promise<void>) | null;
    } catch (e: any) {
      this.running = false;
      this.setStatus({ state: 'error', error: `Compile error: ${e.message}` });
      return;
    }

    try {
      if (setupFn) {
        await setupFn();
      }
      while (this.running && !this.abortError) {
        if (loopFn) {
          await loopFn();
        }
        this.loopCount++;
        this.opts.onLoop(this.loopCount);
        // yield to the event loop so UI updates
        await new Promise<void>((r) => setTimeout(r, 0));
      }
      if (this.abortError) {
        this.setStatus({ state: 'error', error: this.abortError });
      } else {
        this.setStatus({ state: 'idle' });
      }
    } catch (e: any) {
      this.running = false;
      const msg = e && e.message ? e.message : String(e);
      this.setStatus({ state: 'error', error: `Runtime error: ${msg}` });
    } finally {
      this.running = false;
    }
  }

  // Components can set external pin values
  setExternalDigital(pin: number, value: 0 | 1) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    this.pins[pin].externalDigital = value;
    if (this.pins[pin].mode === 'INPUT' || this.pins[pin].mode === 'INPUT_PULLUP') {
      if (this.pins[pin].mode === 'INPUT_PULLUP') {
        // Pullup inverts external signal (button to ground)
        this.pins[pin].digitalValue = value ? 0 : 1;
      } else {
        this.pins[pin].digitalValue = value;
      }
    }
    this.notifyPins();
  }

  setExternalAnalog(pin: number, value: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    this.pins[pin].externalAnalog = Math.max(0, Math.min(1023, Math.round(value)));
    this.notifyPins();
  }

  setUltrasonicDistance(pin: number, distance: number) {
    if (pin < 0 || pin >= TOTAL_PINS) return;
    const comps = this.opts.getComponents();
    const ultra = comps.find((c) => c.type === 'ultrasonic' && c.pins.echo === pin);
    if (ultra) {
      (ultra as any).config = { ...(ultra as any).config, distance };
    }
  }
}

// ===== Servo Proxy =====
export class ServoProxy {
  attached = false;
  pin: number = -1;
  angle = 0;
  min = 544;
  max = 2400;
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string) {
    this.sim = sim;
    this.id = id;
  }

  attach(pin: number, min = 544, max = 2400) {
    this.pin = pin;
    this.min = min;
    this.max = max;
    this.attached = true;
    // Make sure pin is in OUTPUT
    this.sim.pinMode(pin, 1);
  }
  write(angle: number) {
    if (!this.attached) return;
    this.angle = Math.max(0, Math.min(180, angle));
    // Update component state via parent (set servo config)
    const comps = this.sim['opts'].getComponents();
    const servo = comps.find((c) => c.type === 'servo' && c.pins.signal === this.pin);
    if (servo) {
      (servo as any).config = { ...(servo as any).config, attached: true, angle: this.angle };
    }
    this.sim.notifyPins();
  }
  writeMicroseconds(us: number) {
    if (!this.attached) return;
    const range = this.max - this.min;
    const angle = ((us - this.min) / range) * 180;
    this.write(angle);
  }
  read() {
    return this.angle;
  }
  detach() {
    this.attached = false;
  }
  attached_() {
    return this.attached;
  }
}

// ===== LCD Proxy =====
export class LcdProxy {
  rows = 2;
  cols = 16;
  buffer: string[][] = [];
  cursorCol = 0;
  cursorRow = 0;
  private sim: Simulator;
  private id: string;
  private pins: { rs: number; e: number; d4: number; d5: number; d6: number; d7: number };

  constructor(
    sim: Simulator,
    id: string,
    rs: number,
    e: number,
    d4: number,
    d5: number,
    d6: number,
    d7: number
  ) {
    this.sim = sim;
    this.id = id;
    this.pins = { rs, e, d4, d5, d6, d7 };
    for (let r = 0; r < this.rows; r++) {
      this.buffer.push(new Array(this.cols).fill(' '));
    }
  }

  begin(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.buffer = [];
    for (let r = 0; r < rows; r++) {
      this.buffer.push(new Array(cols).fill(' '));
    }
    this.commit();
  }
  clear() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) this.buffer[r][c] = ' ';
    }
    this.cursorCol = 0;
    this.cursorRow = 0;
    this.commit();
  }
  home() {
    this.cursorCol = 0;
    this.cursorRow = 0;
  }
  setCursor(col: number, row: number) {
    this.cursorCol = col;
    this.cursorRow = row;
  }
  cursor() {}
  noCursor() {}
  blink() {}
  noBlink() {}
  display() {}
  noDisplay() {}
  autoscroll() {}
  noAutoscroll() {}
  leftToRight() {}
  rightToLeft() {}
  scrollDisplayLeft() {}
  scrollDisplayRight() {}
  print(value: any, _base?: any) {
    let s: string;
    if (typeof value === 'number') {
      if (Number.isInteger(value)) s = value.toString();
      else s = value.toFixed(2);
    } else if (value === null || value === undefined) {
      s = '';
    } else {
      s = String(value);
    }
    for (const ch of s) {
      if (ch === '\n') {
        this.cursorCol = 0;
        this.cursorRow = (this.cursorRow + 1) % this.rows;
        continue;
      }
      if (this.cursorRow < this.rows && this.cursorCol < this.cols) {
        this.buffer[this.cursorRow][this.cursorCol] = ch;
      }
      this.cursorCol++;
      if (this.cursorCol >= this.cols) {
        this.cursorCol = 0;
        this.cursorRow = (this.cursorRow + 1) % this.rows;
      }
    }
    this.commit();
  }
  write(byte: number) {
    this.print(String.fromCharCode(byte & 0xff));
  }
  private commit() {
    const comps = this.sim['opts'].getComponents();
    const lcd = comps.find((c) => c.type === 'lcd1602');
    if (lcd) {
      (lcd as any).config = {
        ...(lcd as any).config,
        rows: this.rows,
        cols: this.cols,
        buffer: this.buffer.map((r) => r.join('')),
      };
    }
    this.sim.notifyPins();
  }
}

// ===== Wire (I2C) Proxy =====
export class WireProxy {
  begin() {}
  beginTransmission(_addr: number) {}
  endTransmission() {
    return 0;
  }
  write() {}
  requestFrom() {
    return 0;
  }
  available() {
    return 0;
  }
  read() {
    return -1;
  }
  setClock() {}
  onReceive() {}
  onRequest() {}
}

// ===== SPI Proxy (no-op stub for MFRC522) =====
export class SPIProxy {
  begin() {}
  end() {}
  beginTransaction() {}
  endTransaction() {}
  setBitOrder() {}
  setDataMode() {}
  setClockDivider() {}
  transfer(v: number) {
    return v;
  }
  transfer16() {
    return 0;
  }
  usingInterrupt() {}
  notUsingInterrupt() {}
  attachInterrupt() {}
  detachInterrupt() {}
}

// ===== SoftwareSerial Proxy =====
export class SerialProxy {
  private sim: Simulator;
  private id: string;
  constructor(sim: Simulator, id: string) {
    this.sim = sim;
    this.id = id;
  }
  begin(_baud: number) {}
  available() {
    return this.sim.serialAvailable();
  }
  read() {
    return this.sim.serialRead();
  }
  print(v: any, f?: any) {
    this.sim.serialPrint(v, f);
  }
  println(v?: any, f?: any) {
    this.sim.serialPrintln(v, f);
  }
  write(v: any) {
    this.sim.serialWrite(v);
  }
}

// ===== Keypad Proxy =====
// Models the Arduino Keypad library. The user pushes keys via the visual
// keypad (UI), and user-code reads them via `getKey()`.
export class KeypadProxy {
  keymap: any;
  rowPins: number[];
  colPins: number[];
  rows: number;
  cols: number;
  private sim: Simulator;
  private id: string;
  private lastKey: string = '\0';
  private state: string = 'IDLE'; // 'IDLE' | 'PRESSED' | 'HOLD' | 'RELEASED'

  constructor(sim: Simulator, id: string, keymap: any, rowPins: number[], colPins: number[], rows: number, cols: number) {
    this.sim = sim;
    this.id = id;
    this.keymap = keymap;
    this.rowPins = Array.isArray(rowPins) ? rowPins : [];
    this.colPins = Array.isArray(colPins) ? colPins : [];
    this.rows = rows;
    this.cols = cols;
  }

  // Called by the UI when a keypad button is clicked.
  pushKey(key: string) {
    const comps = this.sim['opts'].getComponents();
    const keypad = comps.find((c) => c.type === 'keypad');
    if (!keypad) return;
    const queue = ((keypad as any).config?.queue as string[]) ?? [];
    queue.push(key);
    (keypad as any).config = {
      ...(keypad as any).config,
      queue: [...queue],
      lastPressed: key,
    };
    this.lastKey = key;
    this.state = 'PRESSED';
    this.sim.notifyPins();
  }

  // Returns the next pressed key, or '\0' (NUL) if none.
  // Matches Arduino's Keypad::getKey() semantics (non-blocking).
  // NOTE: To work with JS truthiness (`if (key)`), we return empty string ''
  // when no key is available, since '\0' is truthy in JS (it's a 1-char string).
  getKey(): string {
    const comps = this.sim['opts'].getComponents();
    const keypad = comps.find((c) => c.type === 'keypad');
    if (!keypad) return '';
    const queue = ((keypad as any).config?.queue as string[]) ?? [];
    if (queue.length === 0) {
      this.state = 'IDLE';
      return '';
    }
    const key = queue.shift() as string;
    (keypad as any).config = {
      ...(keypad as any).config,
      queue: [...queue],
    };
    this.lastKey = key;
    this.state = 'PRESSED';
    this.sim.notifyPins();
    return key;
  }

  // Returns array of currently-held keys (we only model single-key at a time, so this returns at most 1).
  getKeys(): string[] {
    return this.lastKey && this.state === 'PRESSED' ? [this.lastKey] : [];
  }

  // Returns current key state: 'IDLE', 'PRESSED', 'HOLD', 'RELEASED'
  getState(): string {
    return this.state;
  }

  // Some sketches call `keypad.keyStateChanged()`. We'll always return true
  // if a key is available, false otherwise (best-effort).
  keyStateChanged(): boolean {
    const comps = this.sim['opts'].getComponents();
    const keypad = comps.find((c) => c.type === 'keypad');
    if (!keypad) return false;
    const queue = ((keypad as any).config?.queue as string[]) ?? [];
    return queue.length > 0;
  }

  // Returns the keymap (used by some advanced sketches).
  getKeys_(): any {
    return this.keymap;
  }

  // Wait for a keypress (blocking). Returns the pressed key when available.
  // Arduino's `waitForKey()` blocks the loop. We emulate this by polling.
  async waitForKey(): Promise<string> {
    while (this.sim.running) {
      const key = this.getKey();
      if (key !== '\0') return key;
      await new Promise<void>((r) => setTimeout(r, 10));
    }
    return '\0';
  }

  addKey(key: string) {
    this.pushKey(key);
  }

  setHoldTime(_ms: number) {}
  setDebounceTime(_ms: number) {}
  addEventListener() {}
  makeKeymap(map: any) {
    return map;
  }
}

// ===== Stepper Proxy (28BYJ-48 + ULN2003) =====
// Models Arduino's Stepper library. step(n) is async (mimics real-world step delay).
export class StepperProxy {
  stepsPerRev: number;
  pin1: number;
  pin2: number;
  pin3?: number;
  pin4?: number;
  rpm: number = 60;
  stepCount: number = 0;
  angle: number = 0;
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string, stepsPerRev: number, pin1: number, pin2: number, pin3?: number, pin4?: number) {
    this.sim = sim;
    this.id = id;
    this.stepsPerRev = stepsPerRev;
    this.pin1 = pin1;
    this.pin2 = pin2;
    this.pin3 = pin3;
    this.pin4 = pin4;
    // Set pins as outputs
    this.sim.pinMode(pin1, 1);
    if (pin3 !== undefined) this.sim.pinMode(pin3, 1);
    if (pin4 !== undefined) this.sim.pinMode(pin4, 1);
    // Initialize component
    const comps = this.sim['opts'].getComponents();
    const stepper = comps.find((c) => c.type === 'stepper');
    if (stepper) {
      (stepper as any).config = {
        ...(stepper as any).config,
        stepsPerRev,
        rpm: 60,
        stepCount: 0,
        angle: 0,
      };
    }
  }

  setSpeed(rpm: number) {
    this.rpm = rpm;
    const comps = this.sim['opts'].getComponents();
    const stepper = comps.find((c) => c.type === 'stepper');
    if (stepper) {
      (stepper as any).config = { ...(stepper as any).config, rpm };
    }
  }

  async step(steps: number): Promise<void> {
    const stepDelay = (60 * 1000) / (this.rpm * this.stepsPerRev); // ms per step
    // We do a coarse approximation: move all steps at once but wait the cumulative delay
    this.stepCount += steps;
    this.angle = ((this.stepCount / this.stepsPerRev) * 360) % 360;
    if (this.angle < 0) this.angle += 360;

    // Update component state
    const comps = this.sim['opts'].getComponents();
    const stepper = comps.find((c) => c.type === 'stepper');
    if (stepper) {
      (stepper as any).config = {
        ...(stepper as any).config,
        stepCount: this.stepCount,
        angle: this.angle,
      };
    }
    this.sim.notifyPins();

    // Wait the equivalent of the step time (scaled by sim speed)
    const totalDelay = Math.abs(steps) * stepDelay;
    if (totalDelay > 0) {
      await this.sim.delay(totalDelay);
    }
  }

  // Non-blocking version (not standard but some libraries use it)
  stepNonBlocking(steps: number) {
    this.stepCount += steps;
    this.angle = ((this.stepCount / this.stepsPerRev) * 360) % 360;
    const comps = this.sim['opts'].getComponents();
    const stepper = comps.find((c) => c.type === 'stepper');
    if (stepper) {
      (stepper as any).config = {
        ...(stepper as any).config,
        stepCount: this.stepCount,
        angle: this.angle,
      };
    }
    this.sim.notifyPins();
  }

  getVersion() {
    return 1;
  }
}

// ===== NeoPixel Proxy (Adafruit_NeoPixel) =====
// Models Adafruit_NeoPixel library. Maintains pixel buffer; `show()` flushes to UI.
export class NeoPixelProxy {
  count: number;
  pin: number;
  brightness: number = 255;
  pixels: Array<{ r: number; g: number; b: number }> = [];
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string, count: number, pin: number) {
    this.sim = sim;
    this.id = id;
    this.count = count;
    this.pin = pin;
    for (let i = 0; i < count; i++) this.pixels.push({ r: 0, g: 0, b: 0 });
    // Set pin as output
    this.sim.pinMode(pin, 1);
    // Initialize component
    const comps = this.sim['opts'].getComponents();
    const neo = comps.find((c) => c.type === 'neopixel');
    if (neo) {
      (neo as any).config = {
        ...(neo as any).config,
        count,
        brightness: 255,
        pixels: this.pixels.map((p) => ({ ...p })),
      };
    }
  }

  begin() {
    this.clear();
    this.show();
  }

  setBrightness(b: number) {
    this.brightness = Math.max(0, Math.min(255, Math.round(b)));
    const comps = this.sim['opts'].getComponents();
    const neo = comps.find((c) => c.type === 'neopixel');
    if (neo) {
      (neo as any).config = { ...(neo as any).config, brightness: this.brightness };
    }
    this.sim.notifyPins();
  }

  numPixels() {
    return this.count;
  }

  setPixelColor(i: number, color: number | { r: number; g: number; b: number }) {
    if (i < 0 || i >= this.count) return;
    if (typeof color === 'number') {
      // Unpack 0xRRGGBB or 0xGGRRBB depending on order; we use 0xRRGGBB by default
      const r = (color >> 16) & 0xff;
      const g = (color >> 8) & 0xff;
      const b = color & 0xff;
      this.pixels[i] = { r, g, b };
    } else {
      this.pixels[i] = { ...color };
    }
  }

  // Adafruit_NeoPixel::Color(r, g, b) helper
  Color(r: number, g: number, b: number) {
    return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
  }

  ColorHSV(hue16: number, sat: number = 255, val: number = 255) {
    // Adafruit_NeoPixel::ColorHSV(uint16_t hue, uint8_t sat, uint8_t val)
    // hue is 0-65535 (representing 0-360°), sat/val are 0-255.
    // Convert to standard HSV (h=0-360, s/v=0-1).
    const h = (hue16 / 65536) * 360;
    const s = sat / 255;
    const v = val / 255;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    return this.Color(
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255)
    );
  }

  clear() {
    for (let i = 0; i < this.count; i++) {
      this.pixels[i] = { r: 0, g: 0, b: 0 };
    }
    this.show();
  }

  show() {
    const comps = this.sim['opts'].getComponents();
    const neo = comps.find((c) => c.type === 'neopixel');
    if (neo) {
      (neo as any).config = {
        ...(neo as any).config,
        pixels: this.pixels.map((p) => ({ ...p })),
      };
    }
    this.sim.notifyPins();
  }

  getPixelColor(i: number) {
    if (i < 0 || i >= this.count) return 0;
    const p = this.pixels[i];
    return this.Color(p.r, p.g, p.b);
  }

  gamma32(c: number) {
    return c; // gamma correction no-op for simplicity
  }
}

// ===== DHT Proxy (DHT11/DHT22) =====
// Models DHT library. Reads temp/humidity from component config (set by UI sliders).
export class DhtProxy {
  pin: number;
  kind: string;
  private sim: Simulator;
  private id: string;
  lastReadMs: number = -9999;
  cachedTemp: number = 25;
  cachedHum: number = 50;

  constructor(sim: Simulator, id: string, pin: number, kind: any) {
    this.sim = sim;
    this.id = id;
    this.pin = pin;
    this.kind = typeof kind === 'string' ? kind : 'dht11';
    // Initialize component
    const comps = this.sim['opts'].getComponents();
    const dht = comps.find((c) => c.type === 'dht');
    if (dht) {
      (dht as any).config = {
        ...(dht as any).config,
        kind: this.kind,
        temperature: 25,
        humidity: 50,
      };
    }
  }

  begin() {
    // no-op
  }

  // Refresh cached values from the component
  private refresh() {
    const comps = this.sim['opts'].getComponents();
    const dht = comps.find((c) => c.type === 'dht');
    if (dht) {
      const cfg = (dht as any).config ?? {};
      this.cachedTemp = typeof cfg.temperature === 'number' ? cfg.temperature : 25;
      this.cachedHum = typeof cfg.humidity === 'number' ? cfg.humidity : 50;
    }
  }

  readTemperature(isFahrenheit: boolean = false): number {
    this.refresh();
    const t = this.cachedTemp;
    return isFahrenheit ? t * 9.0 / 5.0 + 32.0 : t;
  }

  readHumidity(): number {
    this.refresh();
    return this.cachedHum;
  }

  convertCtoF(c: number) {
    return c * 9.0 / 5.0 + 32.0;
  }
  convertFtoC(f: number) {
    return (f - 32.0) * 5.0 / 9.0;
  }
  computeHeatIndex(t: number, h: number, isF: boolean = false) {
    // Simplified heat index
    if (!isF) t = this.convertCtoF(t);
    const hi = 0.5 * (t + 61.0 + (t - 68.0) * 1.2 + h * 0.094);
    return isF ? hi : this.convertFtoC(hi);
  }

  read() {
    // Reads both; returns boolean (true on success)
    this.refresh();
    return true;
  }

  readBool() {
    return this.read();
  }
}

// ===== LCD I2C Proxy (LiquidCrystal_I2C) =====
// Models LiquidCrystal_I2C library for 20x4 (or other) I2C LCD.
export class LCDI2CProxy {
  rows: number;
  cols: number;
  addr: number;
  buffer: string[][] = [];
  cursorCol: number = 0;
  cursorRow: number = 0;
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string, addr: number, cols: number, rows: number) {
    this.sim = sim;
    this.id = id;
    this.addr = addr;
    this.cols = cols;
    this.rows = rows;
    for (let r = 0; r < rows; r++) {
      this.buffer.push(new Array(cols).fill(' '));
    }
  }

  init() { this.commit(); }
  begin(_cols?: number, _rows?: number) { this.commit(); }
  clear() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) this.buffer[r][c] = ' ';
    }
    this.cursorCol = 0;
    this.cursorRow = 0;
    this.commit();
  }
  home() {
    this.cursorCol = 0;
    this.cursorRow = 0;
  }
  setCursor(col: number, row: number) {
    this.cursorCol = col;
    this.cursorRow = row;
  }
  cursor() {}
  noCursor() {}
  blink() {}
  noBlink() {}
  display() {}
  noDisplay() {}
  backlight() {}
  noBacklight() {}
  autoscroll() {}
  noAutoscroll() {}
  leftToRight() {}
  rightToLeft() {}
  scrollDisplayLeft() {}
  scrollDisplayRight() {}
  createChar() {}
  print(value: any, _base?: any) {
    let s: string;
    if (typeof value === 'number') {
      if (Number.isInteger(value)) s = value.toString();
      else s = value.toFixed(2);
    } else if (value === null || value === undefined) {
      s = '';
    } else {
      s = String(value);
    }
    for (const ch of s) {
      if (ch === '\n') {
        this.cursorCol = 0;
        this.cursorRow = (this.cursorRow + 1) % this.rows;
        continue;
      }
      if (this.cursorRow < this.rows && this.cursorCol < this.cols) {
        this.buffer[this.cursorRow][this.cursorCol] = ch;
      }
      this.cursorCol++;
      if (this.cursorCol >= this.cols) {
        this.cursorCol = 0;
        this.cursorRow = (this.cursorRow + 1) % this.rows;
      }
    }
    this.commit();
  }
  write(byte: number) {
    this.print(String.fromCharCode(byte & 0xff));
  }
  private commit() {
    const comps = this.sim['opts'].getComponents();
    const lcd = comps.find((c) => c.type === 'lcd2004');
    if (lcd) {
      (lcd as any).config = {
        ...(lcd as any).config,
        rows: this.rows,
        cols: this.cols,
        buffer: this.buffer.map((r) => r.join('')),
      };
    }
    this.sim.notifyPins();
  }
}

// ===== RFID Proxy (MFRC522) =====
// Models MFRC522 library. The user "scans" a card via the UI (dropdown).
export class RFIDProxy {
  ssPin: number;
  rstPin: number;
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string, ssPin: number, rstPin: number) {
    this.sim = sim;
    this.id = id;
    this.ssPin = ssPin;
    this.rstPin = rstPin;
  }

  // Initialize the MFRC522 hardware (no-op in simulator)
  PCD_Init() {}

  PCD_DumpVersionToSerial() {
    this.sim.serialPrintln('MFRC522 detected');
  }

  // Returns true if a new card is present (i.e., user selected a card)
  PICC_IsNewCardPresent(): boolean {
    const comps = this.sim['opts'].getComponents();
    const rfid = comps.find((c) => c.type === 'rfid');
    if (!rfid) return false;
    const cfg = (rfid as any).config ?? {};
    return !!cfg.cardUid && cfg.cardUid.length > 0;
  }

  // Returns true if the card's serial was successfully read
  PICC_ReadCardSerial(): boolean {
    return this.PICC_IsNewCardPresent();
  }

  // Returns the UID object: { size: number, uidByte: number[] }
  get uid() {
    const comps = this.sim['opts'].getComponents();
    const rfid = comps.find((c) => c.type === 'rfid');
    if (!rfid) return { size: 0, uidByte: [] };
    const cfg = (rfid as any).config ?? {};
    const bytes = Array.isArray(cfg.cardUidBytes) ? cfg.cardUidBytes : [];
    return { size: bytes.length, uidByte: bytes };
  }

  // PICC_GetUID — convenience for some sketches
  PICC_GetUID(): number[] {
    const u = this.uid;
    return u.uidByte;
  }

  PICC_GetType(): string {
    return 'PICC_TYPE_MIFARE_1K';
  }

  // PICC_DumpToSerial — print UID to Serial
  PICC_DumpToSerial(_uid?: any) {
    const u = this.uid;
    if (u.size === 0) {
      this.sim.serialPrintln('(no card)');
      return;
    }
    this.sim.serialPrint('Card UID (decimal): ');
    for (const b of u.uidByte) {
      this.sim.serialPrint(b);
      this.sim.serialPrint(' ');
    }
    this.sim.serialPrintln('');
    this.sim.serialPrint('Card UID (hex): ');
    for (const b of u.uidByte) {
      this.sim.serialPrint('0x');
      this.sim.serialPrint(b.toString(16).toUpperCase().padStart(2, '0'));
      this.sim.serialPrint(' ');
    }
    this.sim.serialPrintln('');
  }

  PICC_HaltA() {}
  PCD_AntennaOff() {}
  PCD_SoftReset() {}
  PCD_SetAntennaState() {}

  // Compatibility: PICC_GetTypeName for some sketches
  PICC_GetTypeName(_piccType: any): string {
    return 'MIFARE 1KB';
  }
}

// ===== RTC Proxy (RTClib DS3231) =====
// Models RTClib. `now()` returns a DateTime object based on real system time
// + user-adjustable offset.
export class RTCProxy {
  offsetMs: number = 0; // offset from real time, set by user
  private sim: Simulator;
  private id: string;

  constructor(sim: Simulator, id: string) {
    this.sim = sim;
    this.id = id;
  }

  begin(): boolean {
    return true;
  }

  // Returns a DateTime-like object with year/month/day/hour/minute/second methods.
  now(): DateTimeProxy {
    const realMs = Date.now() + this.offsetMs;
    const dt = new Date(realMs);
    return new DateTimeProxy(dt);
  }

  // Adjust the RTC to a specific DateTime
  adjust(dt: DateTimeProxy | Date) {
    const newMs = dt instanceof Date ? dt.getTime() : (dt as any).date.getTime();
    this.offsetMs = newMs - Date.now();
    const comps = this.sim['opts'].getComponents();
    const rtc = comps.find((c) => c.type === 'rtc');
    if (rtc) {
      (rtc as any).config = { ...(rtc as any).config, offsetMs: this.offsetMs };
    }
  }

  isRunning(): boolean {
    return true;
  }

  // Temperature (DS3231 has built-in temp sensor)
  getTemperature(): number {
    return 25.0;
  }

  // Allow the user to set an offset in milliseconds (used by the UI)
  setOffsetMs(ms: number) {
    this.offsetMs = ms;
    const comps = this.sim['opts'].getComponents();
    const rtc = comps.find((c) => c.type === 'rtc');
    if (rtc) {
      (rtc as any).config = { ...(rtc as any).config, offsetMs: ms };
    }
  }
}

// ===== DateTime Proxy (RTClib) =====
// Models RTClib's DateTime object. Built on top of JS Date.
export class DateTimeProxy {
  date: Date;
  constructor(date: Date) {
    this.date = date;
  }
  year(): number { return this.date.getFullYear(); }
  month(): number { return this.date.getMonth() + 1; } // 1-12 (RTClib uses 1-12)
  day(): number { return this.date.getDate(); }
  hour(): number { return this.date.getHours(); }
  minute(): number { return this.date.getMinutes(); }
  second(): number { return this.date.getSeconds(); }
  // Day of week: 0=Sunday, 6=Saturday (RTClib uses 0-6 where 0=Sunday)
  dayOfTheWeek(): number { return this.date.getDay(); }
  // 8601 timestamp-style helpers
  unixtime(): number { return Math.floor(this.date.getTime() / 1000); }
  // String formatters
  toString(): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${this.year()}-${pad(this.month())}-${pad(this.day())} ${pad(this.hour())}:${pad(this.minute())}:${pad(this.second())}`;
  }
  text(separator: string = 'T'): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const date = `${this.year()}-${pad(this.month())}-${pad(this.day())}`;
    const time = `${pad(this.hour())}:${pad(this.minute())}:${pad(this.second())}`;
    return `${date}${separator}${time}`;
  }
  // Compare with another DateTime
  operator(other: DateTimeProxy): boolean { return this.date.getTime() === other.date.getTime(); }
  // TimeSpan arithmetic (simplified)
  plus(_seconds: number): DateTimeProxy { return this; }
  minus(_seconds: number): DateTimeProxy { return this; }
  // For DateTime arithmetic in sketches (basic)
  static now(): DateTimeProxy { return new DateTimeProxy(new Date()); }
  timestamp(ts: number): DateTimeProxy { return new DateTimeProxy(new Date(ts * 1000)); }
}

// ===== OLED Proxy (Adafruit_SSD1306) =====
// Models Adafruit_SSD1306 + Adafruit_GFX library.
// Maintains a list of draw commands (instead of pixel buffer) for simplicity.
// `display()` flushes the commands to the component's config (so the visual can render).
export class OLEDProxy {
  width: number;
  height: number;
  private sim: Simulator;
  private id: string;
  // Pending draw commands (cleared by clearDisplay)
  private commands: any[] = [];
  // Cursor / text state
  private cursorX: number = 0;
  private cursorY: number = 0;
  private textSize: number = 1;
  private textColor: number = 1; // WHITE = 1
  private textBgColor: number = 0; // BLACK = 0
  private textWrap: boolean = true;

  constructor(sim: Simulator, id: string, width: number, height: number) {
    this.sim = sim;
    this.id = id;
    this.width = width;
    this.height = height;
    // Initialize component
    const comps = this.sim['opts'].getComponents();
    const oled = comps.find((c) => c.type === 'oled');
    if (oled) {
      (oled as any).config = {
        ...(oled as any).config,
        width,
        height,
        commands: [],
        cursorX: 0,
        cursorY: 0,
        textSize: 1,
        textColor: 1,
        textWrap: true,
      };
    }
  }

  // Initialize the OLED display (Adafruit_SSD1306::begin)
  begin(_vcc: number = 1, _addr: number = 0x3c, _reset: boolean = true, _periph: boolean = false, _res: boolean = false): boolean {
    return true;
  }

  // Reset display (no-op in sim)
  reset() {}

  // Clear the command buffer (doesn't refresh screen until display() is called)
  clearDisplay() {
    this.commands = [];
    this.cursorX = 0;
    this.cursorY = 0;
    // Push a 'clear' command that tells the visual to wipe the canvas
    this.commands.push({ type: 'clear' });
  }

  // Invert display (no-op in sim — just flips color interpretation)
  invertDisplay(_invert: boolean) {}

  // Set rotation (0, 1, 2, 3 = 0°, 90°, 180°, 270°)
  // For simplicity, we just no-op (assume 0°)
  setRotation(_r: number) {}
  getRotation(): number { return 0; }

  // ===== Text state =====
  setTextColor(c: number, bg?: number) {
    this.textColor = c;
    this.textBgColor = bg ?? 0;
  }
  setTextSize(s: number) {
    this.textSize = Math.max(1, Math.floor(s));
  }
  setCursor(x: number, y: number) {
    this.cursorX = Math.max(0, Math.floor(x));
    this.cursorY = Math.max(0, Math.floor(y));
  }
  setTextWrap(w: boolean) {
    this.textWrap = w;
  }
  getTextBounds(_s: string, x: number, y: number, _x1: any, _y1: any, _w: any, _h: any): void {
    // Approximate text bounds
    const w = 6 * this.textSize;
    const h = 8 * this.textSize;
    void x; void y;
  }

  // ===== Drawing primitives =====
  drawPixel(x: number, y: number, color: number) {
    this.commands.push({ type: 'pixel', x, y, color });
  }
  drawFastPixel(x: number, y: number, color: number) {
    this.drawPixel(x, y, color);
  }
  drawLine(x0: number, y0: number, x1: number, y1: number, color: number) {
    this.commands.push({ type: 'line', x0, y0, x1, y1, color });
  }
  drawFastHLine(x: number, y: number, w: number, color: number) {
    this.drawLine(x, y, x + w - 1, y, color);
  }
  drawFastVLine(x: number, y: number, h: number, color: number) {
    this.drawLine(x, y, x, y + h - 1, color);
  }
  drawRect(x: number, y: number, w: number, h: number, color: number) {
    this.commands.push({ type: 'rect', x, y, w, h, color, filled: false });
  }
  fillRect(x: number, y: number, w: number, h: number, color: number) {
    this.commands.push({ type: 'rect', x, y, w, h, color, filled: true });
  }
  drawRoundRect(x: number, y: number, w: number, h: number, r: number, color: number) {
    this.commands.push({ type: 'roundRect', x, y, w, h, r, color, filled: false });
  }
  fillRoundRect(x: number, y: number, w: number, h: number, r: number, color: number) {
    this.commands.push({ type: 'roundRect', x, y, w, h, r, color, filled: true });
  }
  drawCircle(x: number, y: number, r: number, color: number) {
    this.commands.push({ type: 'circle', x, y, r, color, filled: false });
  }
  fillCircle(x: number, y: number, r: number, color: number) {
    this.commands.push({ type: 'circle', x, y, r, color, filled: true });
  }
  drawTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: number) {
    this.commands.push({ type: 'triangle', x0, y0, x1, y1, x2, y2, color, filled: false });
  }
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: number) {
    this.commands.push({ type: 'triangle', x0, y0, x1, y1, x2, y2, color, filled: true });
  }
  drawChar(x: number, y: number, c: string | number, color: number, _bg: number, _size: number): void {
    const ch = typeof c === 'number' ? String.fromCharCode(c & 0xff) : c;
    this.commands.push({ type: 'text', x, y, text: ch, size: this.textSize, color });
  }
  drawBitmap(x: number, y: number, bitmap: any, w: number, h: number, color: number) {
    // bitmap might be a Uint8Array or number[]; pass through
    let data: number[] = [];
    if (Array.isArray(bitmap)) {
      data = bitmap.map((b) => (typeof b === 'number' ? b : 0));
    } else if (bitmap && typeof bitmap.length === 'number') {
      // TypedArray-like
      for (let i = 0; i < bitmap.length; i++) data.push(bitmap[i] | 0);
    }
    this.commands.push({ type: 'bitmap', x, y, w, h, data, color });
  }
  // XBM bitmap (inverted) — same as drawBitmap for our purposes
  drawXBitmap(x: number, y: number, bitmap: any, w: number, h: number, color: number) {
    this.drawBitmap(x, y, bitmap, w, h, color);
  }

  // ===== Text printing =====
  // Approximates Adafruit_GFX text rendering: each char is 6×8 px at size 1
  write(c: number | string): number {
    let s: string;
    if (typeof c === 'number') {
      s = String.fromCharCode(c & 0xff);
    } else {
      s = String(c);
    }
    return this._printInternal(s);
  }
  print(value: any, _base?: any): number {
    let s: string;
    if (typeof value === 'number') {
      if (Number.isInteger(value)) s = value.toString();
      else s = value.toFixed(2);
    } else if (value === null || value === undefined) {
      s = '';
    } else {
      s = String(value);
    }
    return this._printInternal(s);
  }
  println(value?: any, _base?: any): number {
    if (value === undefined || value === null) {
      return this._printInternal('\n');
    }
    let s: string;
    if (typeof value === 'number') {
      if (Number.isInteger(value)) s = value.toString();
      else s = value.toFixed(2);
    } else {
      s = String(value);
    }
    return this._printInternal(s + '\n');
  }
  private _printInternal(s: string): number {
    // Process the string: handle newlines (advance cursor to next row)
    // Each character is 6×8 px at size 1 (6 wide including 1px right padding; 8 tall)
    const charW = 6 * this.textSize;
    const charH = 8 * this.textSize;
    let printed = 0;
    let lineStart = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\n') {
        this.cursorX = 0;
        this.cursorY += charH;
        // Wrap Y if exceeds height
        if (this.cursorY + charH > this.height) {
          this.cursorY = 0;
        }
        continue;
      }
      if (ch === '\r') {
        this.cursorX = 0;
        continue;
      }
      // Check wrap
      if (this.textWrap && this.cursorX + charW > this.width) {
        this.cursorX = 0;
        this.cursorY += charH;
        if (this.cursorY + charH > this.height) {
          this.cursorY = 0;
        }
      }
      // Push text command for single character at current cursor
      this.commands.push({
        type: 'text',
        x: this.cursorX,
        y: this.cursorY,
        text: ch,
        size: this.textSize,
        color: this.textColor,
      });
      this.cursorX += charW;
      printed++;
    }
    return printed;
  }

  // ===== Display refresh =====
  display() {
    // Commit the current commands to the component's config (so the visual can render)
    const comps = this.sim['opts'].getComponents();
    const oled = comps.find((c) => c.type === 'oled');
    if (oled) {
      (oled as any).config = {
        ...(oled as any).config,
        commands: [...this.commands],
        cursorX: this.cursorX,
        cursorY: this.cursorY,
        textSize: this.textSize,
        textColor: this.textColor,
        textWrap: this.textWrap,
      };
    }
    this.sim.notifyPins();
  }

  // ===== Misc =====
  getWidth(): number { return this.width; }
  height() { return this.height; }
  // Adafruit_GFX uses `width()` method (lowercase)
  width_() { return this.width; }
  // Compatibility aliases
  getBuffer(): any[] { return this.commands; }
  dim(_d: boolean) {}
  cp437(_x: boolean) {}
}
