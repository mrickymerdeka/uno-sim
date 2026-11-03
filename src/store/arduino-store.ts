// Zustand store for the Arduino simulator UI

'use client';

import { create } from 'zustand';
import { Simulator } from '@/lib/arduino/simulator';
import { transpile } from '@/lib/arduino/transpiler';
import { DEFAULT_CODE, EXAMPLES } from '@/lib/arduino/examples';
import type {
  AnyComponent,
  ComponentType,
  PinState,
  SerialLine,
  SimulatorStatus,
} from '@/lib/arduino/types';
import { TOTAL_PINS } from '@/lib/arduino/simulator';

let compSeq = 1;
export function makeComponent(type: ComponentType, pins: Record<string, number>): AnyComponent {
  const id = `comp-${compSeq++}`;
  const base = { id, type, name: componentName(type), pins, config: defaultConfig(type) };
  return base as AnyComponent;
}

function componentName(type: ComponentType): string {
  const names: Record<ComponentType, string> = {
    led: 'LED',
    rgb: 'RGB LED',
    button: 'Tombol',
    potentiometer: 'Potensiometer',
    servo: 'Servo',
    buzzer: 'Buzzer',
    lcd1602: 'LCD 16x2',
    segment: '7-Segment',
    ultrasonic: 'HC-SR04',
    ldr: 'LDR',
    tempsensor: 'Sensor Suhu',
    relay: 'Relay DC',
    dcmotor: 'Motor DC',
    pir: 'Sensor PIR',
    keypad: 'Keypad',
    stepper: 'Stepper',
    neopixel: 'NeoPixel',
    dht: 'DHT Sensor',
    lcd2004: 'LCD I2C 20x4',
    rfid: 'RFID RC522',
    rtc: 'RTC DS3231',
    oled: 'OLED SSD1306',
    rotary: 'Rotary Encoder',
    joystick: 'Joystick',
    trafficlight: 'Traffic Light',
    nema17: 'NEMA17 Stepper',
  };
  return names[type];
}

function defaultConfig(type: ComponentType): Record<string, unknown> | undefined {
  switch (type) {
    case 'led':
      return { color: '#22c55e' };
    case 'rgb':
      return { commonAnode: false };
    case 'button':
      return { usePullup: true, pressed: false };
    case 'servo':
      return { attached: false, min: 544, max: 2400, angle: 0 };
    case 'lcd1602':
      return { rows: 2, cols: 16, buffer: ['                ', '                '] };
    case 'segment':
      return { commonAnode: false };
    case 'ultrasonic':
      return { distance: 50 };
    case 'tempsensor':
      // raw 0..1023 → temperature ~25°C for LM35
      return { kind: 'lm35' as const, value: 51 };
    case 'potentiometer':
      return { value: 512 };
    case 'ldr':
      // raw ~600 = decent indoor light
      return { value: 600 };
    case 'relay':
      return { energized: false, trigger: 'HIGH' as const };
    case 'dcmotor':
      return { speed: 0, direction: 0, rpm: 0 };
    case 'pir':
      return { motionDetected: false };
    case 'keypad':
      return {
        rows: 4,
        cols: 4,
        keys: ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'],
        queue: [] as string[],
        lastPressed: '',
      };
    case 'stepper':
      // 28BYJ-48 has 2048 steps per revolution (half-step) or 4096 (full-step)
      return { stepsPerRev: 2048, rpm: 60, stepCount: 0, angle: 0 };
    case 'neopixel':
      return {
        count: 8,
        brightness: 255,
        pixels: Array.from({ length: 8 }, () => ({ r: 0, g: 0, b: 0 })),
      };
    case 'dht':
      return { kind: 'dht11' as const, temperature: 25, humidity: 50 };
    case 'lcd2004':
      return {
        rows: 4,
        cols: 20,
        buffer: ['                    ', '                    ', '                    ', '                    '],
      };
    case 'rfid':
      return {
        cardUid: '',
        cardUidBytes: [] as number[],
      };
    case 'rtc':
      return { offsetMs: 0 };
    case 'oled':
      return {
        width: 128,
        height: 64,
        commands: [],
        cursorX: 0,
        cursorY: 0,
        textSize: 1,
        textColor: 1,
        textWrap: true,
      };
    case 'rotary':
      return {
        position: 0,
        lastClickDirection: null as 'CW' | 'CCW' | null,
        phase: 0,
      };
    case 'joystick':
      return {
        x: 0,
        y: 0,
        pressed: false,
      };
    case 'trafficlight':
      return {
        activeColor: 'off' as 'red' | 'yellow' | 'green' | 'off',
      };
    case 'nema17':
      return {
        stepCount: 0,
        angle: 0,
        enabled: false,
        stepsPerRev: 200,
        lastStepPinValue: 0 as 0 | 1,
      };
    default:
      return undefined;
  }
}

function defaultPinsFor(type: ComponentType): Record<string, number> {
  switch (type) {
    case 'led':
      return { anode: 13 };
    case 'rgb':
      return { r: 9, g: 10, b: 11 };
    case 'button':
      return { signal: 2 };
    case 'potentiometer':
      return { wiper: 14 };
    case 'servo':
      return { signal: 9 };
    case 'buzzer':
      return { signal: 8 };
    case 'lcd1602':
      return { rs: 12, e: 11, d4: 5, d5: 4, d6: 3, d7: 2 };
    case 'segment':
      return { a: 2, b: 3, c: 4, d: 5, e: 6, f: 7, g: 8, dp: 9 };
    case 'ultrasonic':
      return { trigger: 7, echo: 6 };
    case 'ldr':
      return { signal: 14 };
    case 'tempsensor':
      return { signal: 14 };
    case 'relay':
      return { signal: 8 };
    case 'dcmotor':
      // L298N-style default: enable=9 (PWM), in1=7, in2=6
      return { enable: 9, in1: 7, in2: 6 };
    case 'pir':
      return { signal: 2 };
    case 'keypad':
      // Rows: 5,4,3,2 (digital) | Cols: 9,8,7,6 (digital)
      return {
        row1: 5, row2: 4, row3: 3, row4: 2,
        col1: 9, col2: 8, col3: 7, col4: 6,
      };
    case 'stepper':
      // ULN2003: IN1=8, IN2=9, IN3=10, IN4=11
      return { in1: 8, in2: 9, in3: 10, in4: 11 };
    case 'neopixel':
      return { din: 6 };
    case 'dht':
      return { signal: 2 };
    case 'lcd2004':
      // I2C: SDA=A4 (18), SCL=A5 (19) on Uno
      return { sda: 18, scl: 19 };
    case 'rfid':
      // SPI: SS=10, SCK=13, MOSI=11, MISO=12, RST=9
      return { ss: 10, sck: 13, mosi: 11, miso: 12, rst: 9 };
    case 'rtc':
      // I2C: SDA=A4 (18), SCL=A5 (19) on Uno
      return { sda: 18, scl: 19 };
    case 'oled':
      // I2C: SDA=A4 (18), SCL=A5 (19) on Uno
      return { sda: 18, scl: 19 };
    case 'rotary':
      // CLK=2 (interrupt-capable), DT=3, SW=4
      return { clk: 2, dt: 3, sw: 4 };
    case 'joystick':
      // VRx=A0, VRy=A1, SW=2
      return { vrx: 14, vry: 15, sw: 2 };
    case 'trafficlight':
      // Red=10, Yellow=9, Green=8 (PWM-capable pins)
      return { red: 10, yellow: 9, green: 8 };
    case 'nema17':
      // A4988: STEP=3, DIR=4, ENABLE=5
      return { step: 3, dir: 4, enable: 5 };
    default:
      return {};
  }
}

interface ArduinoStoreState {
  code: string;
  components: AnyComponent[];
  pinState: PinState[];
  serial: SerialLine[];
  status: SimulatorStatus;
  millis: number;
  loopCount: number;
  speed: number;
  serialInput: string;
  version: number;
  activeExampleId: string | null;
  sim: Simulator | null;

  // Actions
  setCode(code: string): void;
  loadExample(id: string): void;
  run(): Promise<void>;
  stop(): void;
  reset(): void;
  setSpeed(s: number): void;
  setSerialInput(s: string): void;
  sendSerialInput(): void;
  addComponent(type: ComponentType): void;
  removeComponent(id: string): void;
  updateComponentPins(id: string, pins: Partial<Record<string, number>>): void;
  updateComponentConfig(id: string, config: Record<string, unknown>): void;
  setButtonPress(id: string, pressed: boolean): void;
  setAnalogExternal(id: string, value: number): void;
  setUltrasonicDistance(id: string, distance: number): void;
  setPirMotion(id: string, motion: boolean): void;
  pushKeypadKey(id: string, key: string): void;
  clearKeypadQueue(id: string): void;
  setDhtReading(id: string, temperature: number, humidity: number): void;
  setRfidCard(id: string, cardUid: string, cardUidBytes: number[]): void;
  setRtcOffset(id: string, offsetMs: number): void;
  setNeoPixelCount(id: string, count: number): void;
  setRotaryRotation(id: string, direction: 'CW' | 'CCW'): void;
  setRotaryButton(id: string, pressed: boolean): void;
  setJoystickPosition(id: string, x: number, y: number): void;
  setJoystickButton(id: string, pressed: boolean): void;
  setComponentProp(id: string, key: string, value: unknown): void;
  clearSerial(): void;
}

function freshPinState(): PinState[] {
  return Array.from({ length: TOTAL_PINS }, () => ({
    mode: null as PinState['mode'],
    digitalValue: 0 as 0 | 1,
    pwmValue: 0,
    analogValue: 0,
    externalDigital: 0 as 0 | 1,
    externalAnalog: 0,
  }));
}

export const useArduinoStore = create<ArduinoStoreState>((set, get) => ({
  code: DEFAULT_CODE,
  components: [],
  pinState: freshPinState(),
  serial: [],
  status: { state: 'idle' },
  millis: 0,
  loopCount: 0,
  speed: 1,
  serialInput: '',
  version: 0,
  activeExampleId: 'blink',
  sim: null,

  setCode(code) {
    set({ code });
  },

  loadExample(id) {
    const ex = EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    // Stop any running sim
    const oldSim = get().sim;
    if (oldSim) oldSim.stop();
    const components = (ex.components ?? []).map((c) =>
      makeComponent(c.type as ComponentType, c.pins)
    ) as AnyComponent[];
    // Override config from example if provided
    components.forEach((c, idx) => {
      const exComp = ex.components?.[idx];
      if (exComp?.config) {
        (c as AnyComponent).config = { ...c.config, ...exComp.config };
      }
    });
    set({
      code: ex.code,
      components,
      activeExampleId: id,
      pinState: freshPinState(),
      serial: [],
      status: { state: 'idle' },
      millis: 0,
      loopCount: 0,
      version: get().version + 1,
    });
    // Re-create the simulator and sync component external values.
    const sim = initializeSim(set, get);
    syncComponentExternals(sim, components);
  },

  async run() {
    let sim = get().sim;
    if (!sim) {
      sim = initializeSim(set, get);
    }
    if (sim.running) return;
    // reset state
    sim.reset();
    set({
      pinState: freshPinState(),
      serial: [],
      status: { state: 'idle' },
      millis: 0,
      loopCount: 0,
      version: get().version + 1,
    });
    // Re-sync component external values after reset (so sensors/inputs have correct initial state)
    syncComponentExternals(sim, get().components);
    const tr = transpile(get().code);
    if (!tr.setupFound && !tr.loopFound) {
      set({ status: { state: 'error', error: 'Tidak ada fungsi setup() atau loop()' } });
      return;
    }
    sim.setStatus({ state: 'running' });
    set({ status: { state: 'running' } });
    await sim.run(tr.code);
    // status updated via callback
    set({ status: sim.status });
  },

  stop() {
    const sim = get().sim;
    if (sim) sim.stop();
    set({ status: sim?.status ?? { state: 'idle' } });
  },

  reset() {
    const sim = get().sim;
    if (sim) sim.stop();
    set({
      pinState: freshPinState(),
      serial: [],
      status: { state: 'idle' },
      millis: 0,
      loopCount: 0,
      version: get().version + 1,
    });
    if (sim) {
      sim.reset();
      // Re-sync component external values after reset
      syncComponentExternals(sim, get().components);
    }
  },

  setSpeed(s) {
    set({ speed: s });
    const sim = get().sim;
    if (sim) sim.setSpeed(s);
  },

  setSerialInput(s) {
    set({ serialInput: s });
  },

  sendSerialInput() {
    const sim = get().sim;
    if (!sim) return;
    const text = get().serialInput;
    sim.setSerialInput(sim.serialInputPending + text);
    set({ serialInput: '' });
  },

  addComponent(type) {
    const pins = defaultPinsFor(type);
    const comp = makeComponent(type, pins);
    set((s) => ({ components: [...s.components, comp], version: s.version + 1 }));
  },

  removeComponent(id) {
    set((s) => ({
      components: s.components.filter((c) => c.id !== id),
      version: s.version + 1,
    }));
  },

  updateComponentPins(id, pinPatch) {
    set((s) => ({
      components: s.components.map((c) =>
        c.id === id ? { ...c, pins: { ...c.pins, ...pinPatch } } : c
      ),
      version: s.version + 1,
    }));
  },

  updateComponentConfig(id, config) {
    set((s) => ({
      components: s.components.map((c) =>
        c.id === id ? { ...c, config: { ...c.config, ...config } } : c
      ),
      version: s.version + 1,
    }));
  },

  setComponentProp(id, key, value) {
    set((s) => ({
      components: s.components.map((c) =>
        c.id === id ? { ...c, [key]: value } : c
      ),
      version: s.version + 1,
    }));
  },

  setButtonPress(id, pressed) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'button') return;
    const pin = comp.pins.signal;
    const sim = state.sim;
    if (sim) {
      sim.setExternalDigital(pin, pressed ? 0 : 1); // pullup: pressed = LOW
    }
    // Also store on config so UI shows pressed
    state.updateComponentConfig(id, { pressed });
  },

  setAnalogExternal(id, value) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp) return;
    let pin: number | undefined;
    if (comp.type === 'potentiometer') pin = comp.pins.wiper;
    else if (comp.type === 'ldr') pin = comp.pins.signal;
    else if (comp.type === 'tempsensor') pin = comp.pins.signal;
    if (pin !== undefined) {
      const sim = state.sim;
      if (sim) sim.setExternalAnalog(pin, value);
    }
    state.updateComponentConfig(id, { value });
  },

  setUltrasonicDistance(id, distance) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'ultrasonic') return;
    const sim = state.sim;
    if (sim) sim.setUltrasonicDistance(comp.pins.echo, distance);
    state.updateComponentConfig(id, { distance });
  },

  setPirMotion(id, motion) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'pir') return;
    const pin = comp.pins.signal;
    const sim = state.sim;
    if (sim) sim.setExternalDigital(pin, motion ? 1 : 0);
    state.updateComponentConfig(id, { motionDetected: motion });
  },

  pushKeypadKey(id, key) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'keypad') return;
    // The component's `config.queue` is the source of truth for the keypad's queue.
    // Both the UI (which displays queue.length) and the simulator's KeypadProxy
    // (which reads/writes the queue) read from here.
    const cfg = (comp as any).config ?? {};
    const queue = Array.isArray(cfg.queue) ? [...cfg.queue] : [];
    queue.push(key);
    state.updateComponentConfig(id, { queue, lastPressed: key });
    // Bump version so any subscribed UI re-renders immediately.
    set({ version: get().version + 1 });
  },

  clearKeypadQueue(id) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'keypad') return;
    state.updateComponentConfig(id, { queue: [], lastPressed: '' });
  },

  setDhtReading(id, temperature, humidity) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'dht') return;
    state.updateComponentConfig(id, { temperature, humidity });
  },

  setRfidCard(id, cardUid, cardUidBytes) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'rfid') return;
    state.updateComponentConfig(id, { cardUid, cardUidBytes });
  },

  setRtcOffset(id, offsetMs) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'rtc') return;
    // Update the proxy's offset (so user code gets the new time immediately)
    const sim = state.sim;
    if (sim) {
      const rtcs = (sim as any).rtcs as Map<string, any>;
      if (rtcs && rtcs.size > 0) {
        const firstProxy = Array.from(rtcs.values())[0];
        if (firstProxy && typeof firstProxy.setOffsetMs === 'function') {
          firstProxy.setOffsetMs(offsetMs);
        }
      }
    }
    state.updateComponentConfig(id, { offsetMs });
  },

  setNeoPixelCount(id, count) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'neopixel') return;
    const newPixels = Array.from({ length: count }, () => ({ r: 0, g: 0, b: 0 }));
    state.updateComponentConfig(id, { count, pixels: newPixels });
    // Also update the proxy's count if it exists
    const sim = state.sim;
    if (sim) {
      const neos = (sim as any).neoPixels as Map<string, any>;
      if (neos && neos.size > 0) {
        const firstProxy = Array.from(neos.values())[0];
        if (firstProxy) {
          firstProxy.count = count;
          firstProxy.pixels = newPixels;
          firstProxy.show();
        }
      }
    }
  },

  setRotaryRotation(id, direction) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'rotary') return;
    const cfg = (comp as any).config ?? {};
    const newPos = (cfg.position ?? 0) + (direction === 'CW' ? 1 : -1);
    const phase = ((cfg.phase ?? 0) + (direction === 'CW' ? 1 : 3)) % 4;

    // Trigger a full LOW→HIGH transition on CLK with DT reflecting direction.
    // This matches the standard polling code pattern:
    //   if (currentStateCLK != lastStateCLK && currentStateCLK == 1) {
    //     if (digitalRead(DT) != currentStateCLK) counter--; // CCW
    //     else counter++; // CW
    //   }
    // When CLK goes LOW→HIGH (currentStateCLK == 1):
    //   - DT=HIGH (DT == CLK) → CW (counter++)
    //   - DT=LOW  (DT != CLK) → CCW (counter--)
    const sim = state.sim;
    if (sim) {
      const clkPin = (comp as any).pins.clk;
      const dtPin = (comp as any).pins.dt;
      // Set DT based on direction BEFORE the CLK transition
      sim.setExternalDigital(dtPin, direction === 'CW' ? 1 : 0);
      // Step 1: CLK → LOW (immediately)
      sim.setExternalDigital(clkPin, 0);
      // Step 2: CLK → HIGH after 30ms (LOW→HIGH transition detected by user code polling)
      setTimeout(() => {
        sim.setExternalDigital(clkPin, 1);
      }, 30);
    }
    state.updateComponentConfig(id, { position: newPos, lastClickDirection: direction, phase });
  },

  setRotaryButton(id, pressed) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'rotary') return;
    const pin = (comp as any).pins.sw;
    const sim = state.sim;
    // For pullup: pressed = LOW
    if (sim) sim.setExternalDigital(pin, pressed ? 0 : 1);
    state.updateComponentConfig(id, { buttonPressed: pressed });
  },

  setJoystickPosition(id, x, y) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'joystick') return;
    const pins = (comp as any).pins as { vrx: number; vry: number; sw: number };
    const sim = state.sim;
    if (sim) {
      // Map -100..100 to 0..1023 (center = 512)
      const vrx = Math.round(512 + (x / 100) * 511);
      const vry = Math.round(512 + (y / 100) * 511);
      sim.setExternalAnalog(pins.vrx, vrx);
      sim.setExternalAnalog(pins.vry, vry);
    }
    state.updateComponentConfig(id, { x, y });
  },

  setJoystickButton(id, pressed) {
    const state = get();
    const comp = state.components.find((c) => c.id === id);
    if (!comp || comp.type !== 'joystick') return;
    const pin = (comp as any).pins.sw;
    const sim = state.sim;
    if (sim) sim.setExternalDigital(pin, pressed ? 0 : 1);
    state.updateComponentConfig(id, { pressed });
  },

  clearSerial() {
    set({ serial: [], version: get().version + 1 });
  },
}));

// Helper to initialize the Simulator and wire up callbacks
function initializeSim(
  set: (partial: Partial<ArduinoStoreState>) => void,
  get: () => ArduinoStoreState
): Simulator {
  const sim = new Simulator({
    getComponents: () => get().components,
    onPinUpdate: () => {
      const s = get().sim;
      if (!s) return;
      set({
        pinState: s.pins.map((p) => ({ ...p })),
        version: get().version + 1,
      });
    },
    onSerial: () => {
      const s = get().sim;
      if (!s) return;
      set({ serial: [...s.serial], version: get().version + 1 });
    },
    onStatus: (status) => {
      set({ status });
    },
    onMillis: (ms) => {
      set({ millis: ms });
    },
    onLoop: (count) => {
      set({ loopCount: count });
    },
  });
  sim.setSpeed(get().speed);
  set({ sim });
  return sim;
}

// Helper to push component external values (sensor readings, button states, etc.)
// into the simulator's pin state. Should be called after `sim.reset()` since reset
// clears all pin external values to 0.
function syncComponentExternals(sim: Simulator, components: AnyComponent[]) {
  for (const c of components) {
    const cfg = (c as any).config ?? {};
    if (c.type === 'potentiometer' || c.type === 'ldr' || c.type === 'tempsensor') {
      const pin = (c as any).pins.wiper ?? (c as any).pins.signal;
      const value = typeof cfg.value === 'number' ? cfg.value : 0;
      if (typeof pin === 'number') sim.setExternalAnalog(pin, value);
    } else if (c.type === 'ultrasonic') {
      const distance = typeof cfg.distance === 'number' ? cfg.distance : 50;
      sim.setUltrasonicDistance((c as any).pins.echo, distance);
    } else if (c.type === 'button') {
      const pin = (c as any).pins.signal;
      const pressed = !!cfg.pressed;
      // For pullup: not pressed = HIGH (1), pressed = LOW (0)
      // For pulldown: not pressed = LOW (0), pressed = HIGH (1)
      const usePullup = cfg.usePullup !== false;
      sim.setExternalDigital(pin, pressed ? (usePullup ? 0 : 1) : (usePullup ? 1 : 0));
    } else if (c.type === 'pir') {
      const pin = (c as any).pins.signal;
      const motion = !!cfg.motionDetected;
      sim.setExternalDigital(pin, motion ? 1 : 0);
    } else if (c.type === 'joystick') {
      const pins = (c as any).pins as { vrx: number; vry: number; sw: number };
      const x = typeof cfg.x === 'number' ? cfg.x : 0;
      const y = typeof cfg.y === 'number' ? cfg.y : 0;
      // Map -100..100 to 0..1023
      const vrx = Math.round(512 + (x / 100) * 511);
      const vry = Math.round(512 + (y / 100) * 511);
      sim.setExternalAnalog(pins.vrx, vrx);
      sim.setExternalAnalog(pins.vry, vry);
      // Joystick SW pin defaults to HIGH (pullup, not pressed)
      sim.setExternalDigital(pins.sw, cfg.pressed ? 0 : 1);
    } else if (c.type === 'rotary') {
      const pins = (c as any).pins as { clk: number; dt: number; sw: number };
      // Default: CLK=HIGH, DT=HIGH, SW=HIGH (pullup, not pressed)
      sim.setExternalDigital(pins.clk, 1);
      sim.setExternalDigital(pins.dt, 1);
      sim.setExternalDigital(pins.sw, 1);
    }
  }
}

// Auto-initialize on first import
if (typeof window !== 'undefined') {
  // Defer to next tick so React hydration completes
  setTimeout(() => {
    const st = useArduinoStore.getState();
    if (!st.sim) {
      initializeSim(
        (partial) => useArduinoStore.setState(partial),
        () => useArduinoStore.getState()
      );
    }
  }, 0);
}
