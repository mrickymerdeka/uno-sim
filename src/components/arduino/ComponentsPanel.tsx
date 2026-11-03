'use client';

import { useArduinoStore } from '@/store/arduino-store';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Trash2, Plus, MousePointerClick, Cpu, Lightbulb, Palette, Gauge, Volume2, Monitor, Hash, Ruler, Sun, Thermometer, Zap, RotateCw, Clock, IdCard, Calendar, ArrowUp, ArrowLeft, ArrowRight, ArrowDown, Circle, Square, RectangleHorizontal } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import type { ComponentType, AnyComponent } from '@/lib/arduino/types';
import { PWM_PINS } from '@/lib/arduino/simulator';

const PIN_OPTIONS = [
  // Digital 0-13
  ...Array.from({ length: 14 }, (_, i) => ({ value: String(i), label: String(i), isPwm: PWM_PINS.has(i) })),
  // Analog 14-19 displayed as A0..A5
  ...Array.from({ length: 6 }, (_, i) => ({ value: String(14 + i), label: `A${i}`, isPwm: false })),
];

const ADD_OPTIONS: { type: ComponentType; label: string; icon: any }[] = [
  { type: 'led', label: 'LED', icon: Lightbulb },
  { type: 'rgb', label: 'RGB LED', icon: Palette },
  { type: 'button', label: 'Tombol', icon: MousePointerClick },
  { type: 'potentiometer', label: 'Potensiometer', icon: Gauge },
  { type: 'servo', label: 'Servo', icon: Cpu },
  { type: 'buzzer', label: 'Buzzer', icon: Volume2 },
  { type: 'lcd1602', label: 'LCD 16x2', icon: Monitor },
  { type: 'segment', label: '7-Segment', icon: Hash },
  { type: 'ultrasonic', label: 'HC-SR04', icon: Ruler },
  { type: 'ldr', label: 'LDR', icon: Sun },
  { type: 'tempsensor', label: 'Suhu', icon: Thermometer },
  { type: 'relay', label: 'Relay DC', icon: Zap },
  { type: 'dcmotor', label: 'Motor DC', icon: Cpu },
  { type: 'pir', label: 'Sensor PIR', icon: Sun },
  { type: 'keypad', label: 'Keypad', icon: Hash },
  { type: 'stepper', label: 'Stepper', icon: RotateCw },
  { type: 'neopixel', label: 'NeoPixel', icon: Palette },
  { type: 'dht', label: 'DHT Sensor', icon: Thermometer },
  { type: 'lcd2004', label: 'LCD I2C 20x4', icon: Monitor },
  { type: 'rfid', label: 'RFID RC522', icon: IdCard },
  { type: 'rtc', label: 'RTC DS3231', icon: Clock },
  { type: 'oled', label: 'OLED SSD1306', icon: Monitor },
  { type: 'rotary', label: 'Rotary Encoder', icon: RotateCw },
  { type: 'joystick', label: 'Joystick', icon: ArrowUp },
  { type: 'trafficlight', label: 'Traffic Light', icon: RectangleHorizontal },
  { type: 'nema17', label: 'NEMA17 Stepper', icon: RotateCw },
];

export function ComponentsPanel() {
  const components = useArduinoStore((s) => s.components);
  const version = useArduinoStore((s) => s.version);
  void version;
  const addComponent = useArduinoStore((s) => s.addComponent);
  const removeComponent = useArduinoStore((s) => s.removeComponent);
  const pinState = useArduinoStore((s) => s.pinState);

  const [showAdd, setShowAdd] = useState(false);

  return (
    <div className="flex h-full flex-col rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
        <div className="flex items-center gap-2">
          <Cpu size={14} className="text-muted-foreground" />
          <span className="text-sm font-semibold">Komponen Virtual</span>
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            {components.length}
          </span>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowAdd(!showAdd)}
          className="h-7 gap-1 text-xs"
        >
          <Plus size={12} />
          Tambah
        </Button>
      </div>

      {showAdd && (
        <div className="border-b bg-muted/20 p-2">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {ADD_OPTIONS.map((opt) => (
              <button
                key={opt.type}
                onClick={() => {
                  addComponent(opt.type);
                  setShowAdd(false);
                }}
                className="flex flex-col items-center gap-1 rounded-md border bg-background p-2 text-[10px] hover:bg-accent hover:text-accent-foreground"
              >
                <opt.icon size={16} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto p-2">
        {components.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <Cpu size={32} className="opacity-30" />
            <p className="text-xs">
              Belum ada komponen.
              <br />
              Klik <span className="font-semibold text-foreground">Tambah</span> untuk menambahkan.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {components.map((c) => (
              <ComponentCard key={c.id} comp={c} pinState={pinState} onRemove={() => removeComponent(c.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface CardProps {
  comp: AnyComponent;
  pinState: Array<{ mode: string | null; digitalValue: number; pwmValue: number; analogValue: number }>;
  onRemove: () => void;
}

function ComponentCard({ comp, pinState, onRemove }: CardProps) {
  return (
    <div className="rounded-md border bg-background p-3">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <div className="text-xs font-semibold">{comp.name}</div>
          <div className="text-[10px] font-mono text-muted-foreground">{comp.type}</div>
        </div>
        <Button size="sm" variant="ghost" onClick={onRemove} className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-500">
          <Trash2 size={12} />
        </Button>
      </div>

      {/* Visual + controls */}
      <div className="mb-3 flex items-center justify-center rounded-md bg-muted/30 p-3">
        <ComponentVisual comp={comp} pinState={pinState} />
      </div>

      {/* Pin assignment */}
      <PinAssignment comp={comp} />
    </div>
  );
}

function PinAssignment({ comp }: { comp: AnyComponent }) {
  const updatePins = useArduinoStore((s) => s.updateComponentPins);
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(comp.pins).map(([role, pin]) => (
        <div key={role} className="flex items-center gap-1 rounded-md border bg-muted/20 px-1.5 py-0.5">
          <span className="text-[10px] font-mono uppercase text-muted-foreground">{role}</span>
          <Select
            value={String(pin)}
            onValueChange={(v) => updatePins(comp.id, { [role]: parseInt(v, 10) })}
          >
            <SelectTrigger className="h-6 w-12 border-none bg-transparent p-0 text-[10px] font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PIN_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-[10px]">
                  {opt.label}
                  {opt.isPwm && <span className="ml-1 text-emerald-500">~</span>}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  );
}

function ComponentVisual({ comp, pinState }: CardProps) {
  switch (comp.type) {
    case 'led':
      return <LedVisual comp={comp} pinState={pinState} />;
    case 'rgb':
      return <RgbVisual comp={comp} pinState={pinState} />;
    case 'button':
      return <ButtonVisual comp={comp} pinState={pinState} />;
    case 'potentiometer':
      return <PotVisual comp={comp} pinState={pinState} />;
    case 'servo':
      return <ServoVisual comp={comp} pinState={pinState} />;
    case 'buzzer':
      return <BuzzerVisual comp={comp} pinState={pinState} />;
    case 'lcd1602':
      return <LcdVisual comp={comp} pinState={pinState} />;
    case 'segment':
      return <SegmentVisual comp={comp} pinState={pinState} />;
    case 'ultrasonic':
      return <UltrasonicVisual comp={comp} pinState={pinState} />;
    case 'ldr':
      return <LdrVisual comp={comp} pinState={pinState} />;
    case 'tempsensor':
      return <TempSensorVisual comp={comp} pinState={pinState} />;
    case 'relay':
      return <RelayVisual comp={comp} pinState={pinState} />;
    case 'dcmotor':
      return <DcMotorVisual comp={comp} pinState={pinState} />;
    case 'pir':
      return <PirVisual comp={comp} pinState={pinState} />;
    case 'keypad':
      return <KeypadVisual comp={comp} pinState={pinState} />;
    case 'stepper':
      return <StepperVisual comp={comp} pinState={pinState} />;
    case 'neopixel':
      return <NeoPixelVisual comp={comp} pinState={pinState} />;
    case 'dht':
      return <DhtVisual comp={comp} pinState={pinState} />;
    case 'lcd2004':
      return <Lcd2004Visual comp={comp} pinState={pinState} />;
    case 'rfid':
      return <RfidVisual comp={comp} pinState={pinState} />;
    case 'rtc':
      return <RtcVisual comp={comp} pinState={pinState} />;
    case 'oled':
      return <OLEDVisual comp={comp} pinState={pinState} />;
    case 'rotary':
      return <RotaryVisual comp={comp} pinState={pinState} />;
    case 'joystick':
      return <JoystickVisual comp={comp} pinState={pinState} />;
    case 'trafficlight':
      return <TrafficLightVisual comp={comp} pinState={pinState} />;
    case 'nema17':
      return <Nema17Visual comp={comp} pinState={pinState} />;
    default:
      return null;
  }
}

// ===== LED =====
function LedVisual({ comp, pinState }: CardProps) {
  const pin = (comp as any).pins.anode as number;
  const st = pinState[pin];
  if (!st) return null;
  const color = (comp as any).config?.color as string;
  const value = st.digitalValue;
  const pwm = st.pwmValue;
  const brightness = st.mode === 'OUTPUT' && PWM_PINS.has(pin) ? pwm / 255 : value;
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <div
          className="h-12 w-12 rounded-full transition-all duration-75"
          style={{
            backgroundColor: color,
            opacity: brightness * 0.9 + 0.05,
            boxShadow:
              brightness > 0
                ? `0 0 ${brightness * 24}px ${brightness * 8}px ${color}, inset 0 0 ${brightness * 12}px rgba(255,255,255,${brightness * 0.4})`
                : 'inset 0 0 8px rgba(0,0,0,0.4)',
            border: `2px solid ${color}aa`,
          }}
        />
        <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-30" />
      </div>
      <div className="text-xs">
        <div className="font-mono">Pin {pin}</div>
        <div className="text-[10px] text-muted-foreground">
          {brightness > 0 ? `PWM ${Math.round(brightness * 255)}` : 'OFF'}
        </div>
      </div>
    </div>
  );
}

// ===== RGB LED =====
function RgbVisual({ comp, pinState }: CardProps) {
  const pins = (comp as any).pins as { r: number; g: number; b: number };
  const r = pinState[pins.r];
  const g = pinState[pins.g];
  const b = pinState[pins.b];
  if (!r || !g || !b) return null;
  const rv = PWM_PINS.has(pins.r) ? r.pwmValue : r.digitalValue * 255;
  const gv = PWM_PINS.has(pins.g) ? g.pwmValue : g.digitalValue * 255;
  const bv = PWM_PINS.has(pins.b) ? b.pwmValue : b.digitalValue * 255;
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-12 w-12 rounded-full border-2 border-slate-300"
        style={{
          backgroundColor: `rgb(${rv}, ${gv}, ${bv})`,
          boxShadow: `0 0 ${Math.max(rv, gv, bv) / 4}px ${Math.max(rv, gv, bv) / 8}px rgba(${rv},${gv},${bv},0.8)`,
        }}
      />
      <div className="flex flex-col gap-0.5 text-[10px] font-mono">
        <span className="text-rose-500">R: {rv}</span>
        <span className="text-emerald-500">G: {gv}</span>
        <span className="text-cyan-500">B: {bv}</span>
      </div>
    </div>
  );
}

// ===== Button =====
function ButtonVisual({ comp }: CardProps) {
  const setButtonPress = useArduinoStore((s) => s.setButtonPress);
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const pressed = (compState as any)?.config?.pressed ?? false;
  const usePullup = (comp as any).config?.usePullup ?? true;
  const pin = (comp as any).pins.signal as number;

  const handlePress = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setButtonPress(comp.id, true);
  };
  const handleRelease = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setButtonPress(comp.id, false);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        onMouseDown={handlePress}
        onMouseUp={handleRelease}
        onMouseLeave={handleRelease}
        onTouchStart={handlePress}
        onTouchEnd={handleRelease}
        className={cn(
          'relative h-12 w-12 rounded-full border-2 transition-all',
          pressed
            ? 'border-emerald-600 bg-emerald-500 shadow-inner'
            : 'border-slate-400 bg-slate-200 shadow-md hover:bg-slate-300'
        )}
        aria-label="Tombol"
      >
        <div className={cn('absolute inset-2 rounded-full', pressed ? 'bg-emerald-700' : 'bg-slate-400')} />
      </button>
      <div className="flex items-center gap-2">
        <Switch
          checked={usePullup}
          onCheckedChange={() => {
            const store = useArduinoStore.getState();
            store.updateComponentConfig(comp.id, { usePullup: !usePullup });
          }}
        />
        <span className="text-[10px] text-muted-foreground">Pullup (Pin {pin})</span>
      </div>
      <div className="text-[10px] font-mono text-muted-foreground">
        State: {pressed ? (usePullup ? 'LOW' : 'HIGH') : usePullup ? 'HIGH' : 'LOW'}
      </div>
    </div>
  );
}

// ===== Potentiometer =====
function PotVisual({ comp, pinState }: CardProps) {
  const setAnalogExternal = useArduinoStore((s) => s.setAnalogExternal);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const value = (compState as any)?.config?.value ?? 512;
  const pin = (comp as any).pins.wiper as number;
  const analog = pinState[pin]?.analogValue ?? value;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-3">
        <div className="relative h-12 w-12 rounded-full border-2 border-slate-400 bg-slate-100">
          <div
            className="absolute left-1/2 top-1/2 h-1 w-6 origin-left rounded bg-slate-700"
            style={{ transform: `translateY(-50%) rotate(${(value / 1023) * 270 - 135}deg)` }}
          />
          <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-700" />
        </div>
        <div className="flex flex-col items-center">
          <div className="font-mono text-sm font-semibold">{value}</div>
          <div className="text-[10px] text-muted-foreground">0-1023</div>
        </div>
      </div>
      <Slider
        value={[value]}
        min={0}
        max={1023}
        step={1}
        onValueChange={(v) => setAnalogExternal(comp.id, v[0])}
        className="w-full"
      />
      <div className="text-[10px] font-mono text-muted-foreground">
        analogRead(A{pin - 14}) = {analog}
      </div>
    </div>
  );
}

// ===== Servo =====
function ServoVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const angle = (compState as any)?.config?.angle ?? 0;
  const attached = (compState as any)?.config?.attached ?? false;
  const pin = (comp as any).pins.signal as number;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-20 w-20 rounded-full border-4 border-slate-300 bg-slate-200">
        <div
          className="absolute left-1/2 top-1/2 h-1.5 w-9 origin-left -translate-y-1/2 rounded bg-rose-600 transition-transform duration-100"
          style={{ transform: `rotate(${angle - 90}deg)` }}
        />
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-700" />
        {/* Angle markers */}
        {[0, 45, 90, 135, 180].map((a) => {
          const rad = ((a - 90) * Math.PI) / 180;
          return (
            <div
              key={a}
              className="absolute text-[7px] text-slate-500"
              style={{
                left: `calc(50% + ${Math.sin(rad) * 36}px)`,
                top: `calc(50% - ${Math.cos(rad) * 36}px)`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              {a}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className={cn('inline-block h-2 w-2 rounded-full', attached ? 'bg-emerald-500' : 'bg-slate-400')} />
        <span className="font-mono">
          {attached ? `${angle}°` : 'tidak terpasang'}
        </span>
      </div>
      <div className="text-[10px] text-muted-foreground">Pin {pin}</div>
    </div>
  );
}

// ===== Buzzer =====
function BuzzerVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const freq = (compState as any)?.config?.freq ?? 0;
  const playing = (compState as any)?.config?.playing ?? false;
  const pin = (comp as any).pins.signal as number;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <div
          className={cn(
            'absolute h-12 w-12 rounded-full border-4',
            playing ? 'border-amber-500 bg-amber-500/20 animate-pulse' : 'border-slate-400 bg-slate-200'
          )}
        />
        <div className="absolute h-4 w-4 rounded-full bg-slate-700" />
        {playing && freq > 0 && (
          <>
            <div
              className="absolute h-16 w-16 animate-ping rounded-full border-2 border-amber-500/40"
              style={{ animationDuration: `${Math.max(0.1, 1 / (freq / 100))}s` }}
            />
            <div
              className="absolute h-20 w-20 animate-ping rounded-full border border-amber-500/20"
              style={{ animationDuration: `${Math.max(0.2, 1 / (freq / 200))}s` }}
            />
          </>
        )}
      </div>
      <div className="text-xs font-mono">
        {playing ? `${freq} Hz` : 'idle'}
      </div>
      <div className="text-[10px] text-muted-foreground">Pin {pin}</div>
    </div>
  );
}

// ===== LCD 16x2 =====
function LcdVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const buffer = (compState as any)?.config?.buffer as string[] | undefined;
  const cols = (compState as any)?.config?.cols as number ?? 16;
  const rows = (compState as any)?.config?.rows as number ?? 2;

  const displayRows = buffer && buffer.length > 0 ? buffer : Array.from({ length: rows }, () => ' '.repeat(cols));

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-lg border-4 border-slate-700 bg-emerald-950/80 p-3 shadow-inner">
        <div className="flex flex-col gap-1 font-mono text-xs leading-tight text-emerald-300" style={{ textShadow: '0 0 4px rgba(110, 231, 135, 0.6)' }}>
          {displayRows.map((row, idx) => (
            <div key={idx} className="overflow-hidden whitespace-pre" style={{ width: `${cols * 0.6}rem` }}>
              {row.padEnd(cols).slice(0, cols)}
            </div>
          ))}
        </div>
      </div>
      <div className="text-[10px] text-muted-foreground">LCD {cols}x{rows}</div>
    </div>
  );
}

// ===== 7-Segment =====
const SEGMENT_MAP: Record<string, number[]> = {
  '0': [1,1,1,1,1,1,0],
  '1': [0,1,1,0,0,0,0],
  '2': [1,1,0,1,1,0,1],
  '3': [1,1,1,1,0,0,1],
  '4': [0,1,1,0,0,1,1],
  '5': [1,0,1,1,0,1,1],
  '6': [1,0,1,1,1,1,1],
  '7': [1,1,1,0,0,0,0],
  '8': [1,1,1,1,1,1,1],
  '9': [1,1,1,1,0,1,1],
};

function SegmentVisual({ comp, pinState }: CardProps) {
  const pins = (comp as any).pins as {
    a: number; b: number; c: number; d: number;
    e: number; f: number; g: number; dp?: number;
  };
  // For simplicity, drive 7-seg based on pin states — each segment lights if its pin is HIGH
  const segs = ['a','b','c','d','e','f','g'].map((s, i) => {
    const p = (pins as any)[s] as number;
    return pinState[p]?.digitalValue ?? 0;
  });

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 60 90" className="h-24 w-16">
        {/* a */}
        <Segment x1={12} y1={4} x2={48} y2={4} active={segs[0]} type="h" />
        {/* b */}
        <Segment x1={50} y1={8} x2={50} y2={40} active={segs[1]} type="v" />
        {/* c */}
        <Segment x1={50} y1={48} x2={50} y2={80} active={segs[2]} type="v" />
        {/* d */}
        <Segment x1={12} y1={84} x2={48} y2={84} active={segs[3]} type="h" />
        {/* e */}
        <Segment x1={10} y1={48} x2={10} y2={80} active={segs[4]} type="v" />
        {/* f */}
        <Segment x1={10} y1={8} x2={10} y2={40} active={segs[5]} type="v" />
        {/* g */}
        <Segment x1={12} y1={44} x2={48} y2={44} active={segs[6]} type="h" />
        {/* dp */}
        {pins.dp !== undefined && (
          <circle cx={55} cy={84} r={3} fill={pinState[pins.dp]?.digitalValue ? '#ef4444' : '#1f2937'} />
        )}
      </svg>
      <div className="text-[10px] text-muted-foreground">
        Pins a-g: {pins.a}-{pins.g}{pins.dp !== undefined ? ` (dp ${pins.dp})` : ''}
      </div>
    </div>
  );
}

function Segment({ x1, y1, x2, y2, active, type }: { x1: number; y1: number; x2: number; y2: number; active: number; type: 'h' | 'v' }) {
  const color = active ? '#ef4444' : '#1f2937';
  const w = type === 'h' ? 36 : 4;
  const h = type === 'h' ? 4 : 32;
  return (
    <rect
      x={Math.min(x1, x2)}
      y={Math.min(y1, y2)}
      width={w}
      height={h}
      rx={2}
      fill={color}
      style={active ? { filter: 'drop-shadow(0 0 3px rgba(239,68,68,0.7))' } : undefined}
    />
  );
}

// ===== Ultrasonic =====
function UltrasonicVisual({ comp }: CardProps) {
  const setUltrasonicDistance = useArduinoStore((s) => s.setUltrasonicDistance);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const distance = (compState as any)?.config?.distance ?? 50;
  const pins = (comp as any).pins as { trigger: number; echo: number };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-2">
        <div className="rounded-md border-2 border-slate-400 bg-slate-700 p-2">
          <div className="text-[10px] font-mono text-slate-300">TRIG</div>
          <div className="flex gap-0.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-2 w-1 bg-slate-500" />
            ))}
          </div>
        </div>
        <div className="rounded-md border-2 border-slate-400 bg-slate-700 p-2">
          <div className="text-[10px] font-mono text-slate-300">ECHO</div>
          <div className="flex gap-0.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-2 w-1 bg-slate-500" />
            ))}
          </div>
        </div>
      </div>
      <div className="w-full">
        <Label className="text-[10px] text-muted-foreground">Jarak: {distance} cm</Label>
        <Slider
          value={[distance]}
          min={2}
          max={400}
          step={1}
          onValueChange={(v) => setUltrasonicDistance(comp.id, v[0])}
          className="w-full"
        />
      </div>
      <div className="text-[10px] font-mono text-muted-foreground">
        TRIG={pins.trigger} ECHO={pins.echo}
      </div>
    </div>
  );
}

// ===== LDR =====
function LdrVisual({ comp, pinState }: CardProps) {
  const setAnalogExternal = useArduinoStore((s) => s.setAnalogExternal);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const value = (compState as any)?.config?.value ?? 600;
  const pin = (comp as any).pins.signal as number;

  // Light intensity 0..100%
  const intensity = (value / 1023) * 100;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-3">
        <div
          className="h-12 w-12 rounded-full border-2 border-amber-500"
          style={{
            backgroundColor: `hsl(${Math.min(60, 60 * (1 - intensity / 200))}, 100%, ${30 + intensity / 2}%)`,
            boxShadow: `0 0 ${intensity / 4}px ${intensity / 8}px rgba(255, 200, 0, ${intensity / 100})`,
          }}
        />
        <div className="text-center">
          <div className="font-mono text-sm font-semibold">{value}</div>
          <div className="text-[10px] text-muted-foreground">{intensity.toFixed(0)}% cahaya</div>
        </div>
      </div>
      <Slider
        value={[value]}
        min={0}
        max={1023}
        step={1}
        onValueChange={(v) => setAnalogExternal(comp.id, v[0])}
        className="w-full"
      />
      <div className="text-[10px] font-mono text-muted-foreground">A{pin - 14}</div>
    </div>
  );
}

// ===== Temperature sensor =====
function TempSensorVisual({ comp, pinState }: CardProps) {
  const setAnalogExternal = useArduinoStore((s) => s.setAnalogExternal);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const rawValue = (compState as any)?.config?.value ?? 51;
  const kind = (comp as any)?.config?.kind ?? 'lm35';
  const pin = (comp as any).pins.signal as number;

  // For LM35: 10mV/°C, ADC maps 0-5V to 0-1023
  // rawValue (0-1023) corresponds to 0-5V = 0-500°C (for LM35)
  // For TMP36: 750mV at 25°C, 10mV/°C
  let tempC = 0;
  if (kind === 'lm35') {
    tempC = (rawValue * 5.0 / 1024.0) / 0.01;
  } else if (kind === 'tmp36') {
    tempC = ((rawValue * 5.0 / 1024.0) - 0.75) / 0.01 + 25;
  }

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-3">
        <div className="relative h-12 w-6 rounded-full border-2 border-rose-300 bg-rose-100">
          <div
            className="absolute bottom-0 left-0 right-0 rounded-b-full transition-all"
            style={{
              height: `${Math.max(0, Math.min(100, (tempC + 20) / 1.2))}%`,
              background: `linear-gradient(to top, #ef4444, #f97316, #fbbf24)`,
            }}
          />
        </div>
        <div className="text-center">
          <div className="font-mono text-lg font-bold text-rose-600">{tempC.toFixed(1)}°</div>
          <div className="text-[10px] text-muted-foreground">{kind.toUpperCase()}</div>
        </div>
      </div>
      <Slider
        value={[rawValue]}
        min={0}
        max={1023}
        step={1}
        onValueChange={(v) => setAnalogExternal(comp.id, v[0])}
        className="w-full"
      />
      <div className="text-[10px] font-mono text-muted-foreground">A{pin - 14} = {rawValue}</div>
    </div>
  );
}

// ===== Relay DC =====
function RelayVisual({ comp, pinState }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const pin = (comp as any).pins.signal as number;
  const trigger = (comp as any)?.config?.trigger ?? 'HIGH';
  const st = pinState[pin];
  const pinValue = st?.digitalValue ?? 0;
  const pwm = st?.pwmValue ?? 0;
  const isPwm = PWM_PINS.has(pin);
  // Effective signal level (0..255)
  const level = isPwm ? pwm : pinValue * 255;
  // Energized when level matches trigger level (HIGH = level > 127; LOW = level < 128)
  const energized = trigger === 'HIGH' ? level > 127 : level < 128;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 140 80" className="w-full max-w-[220px]">
        {/* Coil */}
        <rect x="10" y="20" width="40" height="40" rx="3" fill="#1f2937" stroke="#4b5563" />
        <text x="30" y="45" textAnchor="middle" fontSize="9" fill="#9ca3af" fontFamily="monospace">COIL</text>
        <text x="30" y="72" textAnchor="middle" fontSize="8" fill="#6b7280" fontFamily="monospace">pin {pin}</text>

        {/* Coil input wire */}
        <line x1="50" y1="40" x2="70" y2="40" stroke={energized ? '#ef4444' : '#6b7280'} strokeWidth="2" />
        {energized && (
          <circle cx="60" cy="40" r="3" fill="#ef4444">
            <animate attributeName="opacity" values="1;0.4;1" dur="0.6s" repeatCount="indefinite" />
          </circle>
        )}

        {/* Common (COM) contact */}
        <line x1="70" y1="40" x2="95" y2="40" stroke="#4b5563" strokeWidth="2" />
        <circle cx="70" y="40" r="2.5" fill="#6b7280" />
        <text x="70" y="55" textAnchor="middle" fontSize="8" fill="#6b7280" fontFamily="monospace">COM</text>

        {/* Pivot for armature */}
        <circle cx="70" cy="40" r="2.5" fill="#1f2937" />

        {/* Armature (the switch lever) */}
        <line
          x1="70"
          y1="40"
          x2={energized ? 95 : 105}
          y2={energized ? 20 : 30}
          stroke={energized ? '#ef4444' : '#10b981'}
          strokeWidth="2.5"
          style={{ transition: 'all 0.15s ease-out' }}
        />

        {/* NC (Normally Closed) contact — top right */}
        <circle cx="95" cy="20" r="2.5" fill={energized ? '#6b7280' : '#10b981'} />
        <line x1="95" y1="20" x2="125" y2="20" stroke={energized ? '#6b7280' : '#10b981'} strokeWidth="2" />
        <text x="115" y="14" textAnchor="middle" fontSize="8" fill={energized ? '#6b7280' : '#10b981'} fontFamily="monospace">NC</text>

        {/* NO (Normally Open) contact — bottom right */}
        <circle cx="105" cy="30" r="2.5" fill={energized ? '#ef4444' : '#6b7280'} />
        <line x1="105" y1="30" x2="125" y2="30" stroke={energized ? '#ef4444' : '#6b7280'} strokeWidth="2" />
        <text x="115" y="44" textAnchor="middle" fontSize="8" fill={energized ? '#ef4444' : '#6b7280'} fontFamily="monospace">NO</text>
      </svg>
      <div className="flex items-center gap-2 text-xs">
        <span
          className={cn(
            'inline-block h-2 w-2 rounded-full',
            energized ? 'bg-rose-500 animate-pulse' : 'bg-slate-400'
          )}
        />
        <span className={cn('font-mono', energized ? 'text-rose-600' : 'text-muted-foreground')}>
          {energized ? 'ENERGIZED' : 'IDLE'}
        </span>
        <span className="text-[10px] text-muted-foreground">(trigger: {trigger})</span>
      </div>
    </div>
  );
}

// ===== DC Motor =====
function DcMotorVisual({ comp, pinState }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const pins = (comp as any).pins as { enable: number; in1?: number; in2?: number };
  const enPin = pins.enable;
  const in1Pin = pins.in1;
  const in2Pin = pins.in2;
  const enSt = pinState[enPin];
  const pwm = enSt?.pwmValue ?? enSt?.digitalValue * 255 ?? 0;
  const enIsPwm = PWM_PINS.has(enPin);

  // Compute speed (0..255)
  const speed = enIsPwm ? pwm : (enSt?.digitalValue ?? 0) * 255;

  // Compute direction: 1 = forward, -1 = reverse, 0 = stop
  let direction = 0;
  if (in1Pin !== undefined && in2Pin !== undefined) {
    const v1 = pinState[in1Pin]?.digitalValue ?? 0;
    const v2 = pinState[in2Pin]?.digitalValue ?? 0;
    if (v1 && !v2) direction = 1;
    else if (!v1 && v2) direction = -1;
    else direction = 0; // brake (both same)
  } else {
    // Single-pin mode: always forward
    direction = speed > 0 ? 1 : 0;
  }

  const speedPct = (speed / 255) * 100;
  const rotationDuration = direction !== 0 && speed > 0 ? Math.max(0.1, 2 / (speed / 50)) : 0;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-20 w-20 items-center justify-center">
        {/* Motor body */}
        <div className="absolute h-16 w-16 rounded-full border-4 border-slate-600 bg-slate-700 shadow-inner" />
        <div className="absolute h-10 w-10 rounded-full bg-slate-800" />
        {/* Rotor (rotating indicator) */}
        <div
          className="absolute h-1 w-7 origin-left rounded bg-rose-500"
          style={{
            transform: `translateY(-50%) rotate(0deg)`,
            transformOrigin: 'left center',
            animation: direction !== 0 && speed > 0 ? `spin-${direction > 0 ? 'cw' : 'ccw'} ${rotationDuration}s linear infinite` : 'none',
          }}
        />
        <style>{`
          @keyframes spin-cw { from { transform: translateY(-50%) rotate(0deg); } to { transform: translateY(-50%) rotate(360deg); } }
          @keyframes spin-ccw { from { transform: translateY(-50%) rotate(0deg); } to { transform: translateY(-50%) rotate(-360deg); } }
        `}</style>
        {/* "+" marker on motor */}
        <div className="absolute h-3 w-3 rounded-full bg-slate-900" />
      </div>
      <div className="flex items-center gap-3 text-xs">
        <span className={cn('font-mono', speed > 0 ? 'text-emerald-600' : 'text-muted-foreground')}>
          {speed}/255
        </span>
        <span className="font-mono">
          {direction > 0 ? '↻ FWD' : direction < 0 ? '↺ REV' : '■ STOP'}
        </span>
      </div>
      <div className="text-[10px] text-muted-foreground">
        EN={enPin}{in1Pin !== undefined ? ` · IN1=${in1Pin} · IN2=${in2Pin}` : ' (single-pin mode)'}
      </div>
      {/* Speed bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all"
          style={{ width: `${speedPct}%` }}
        />
      </div>
    </div>
  );
}

// ===== PIR Sensor =====
function PirVisual({ comp, pinState }: CardProps) {
  const setPirMotion = useArduinoStore((s) => s.setPirMotion);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const motion = (compState as any)?.config?.motionDetected ?? false;
  const pin = (comp as any).pins.signal as number;
  const st = pinState[pin];
  void st;

  const toggle = () => setPirMotion(comp.id, !motion);

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        onClick={toggle}
        className={cn(
          'relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 transition-all',
          motion
            ? 'border-rose-500 bg-rose-100 shadow-[0_0_12px_2px_rgba(239,68,68,0.4)]'
            : 'border-slate-400 bg-slate-200'
        )}
        title="Klik untuk simulasikan deteksi gerakan"
      >
        {/* PIR dome (the lens) */}
        <div
          className={cn(
            'h-8 w-8 rounded-full transition-all',
            motion ? 'bg-rose-500' : 'bg-slate-500'
          )}
          style={{
            boxShadow: motion ? '0 0 8px 2px rgba(239,68,68,0.7) inset' : 'inset 0 1px 2px rgba(0,0,0,0.3)',
          }}
        />
        {motion && (
          <div className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] font-bold text-white animate-pulse">
            !
          </div>
        )}
      </button>
      <div className="text-xs font-mono">
        <span className={motion ? 'text-rose-600' : 'text-muted-foreground'}>
          {motion ? 'MOTION!' : 'idle'}
        </span>
      </div>
      <div className="text-[10px] text-muted-foreground">
        Pin {pin} · {motion ? 'HIGH' : 'LOW'}
      </div>
      <div className="text-[10px] text-muted-foreground">
        Klik sensor untuk toggle
      </div>
    </div>
  );
}

// ===== Keypad =====
function KeypadVisual({ comp, pinState }: CardProps) {
  const pushKeypadKey = useArduinoStore((s) => s.pushKeypadKey);
  const clearKeypadQueue = useArduinoStore((s) => s.clearKeypadQueue);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const rows = cfg.rows ?? 4;
  const cols = cfg.cols ?? 4;
  const keys: string[] = Array.isArray(cfg.keys) && cfg.keys.length > 0
    ? cfg.keys
    : ['1','2','3','A','4','5','6','B','7','8','9','C','*','0','#','D'];
  const queue: string[] = Array.isArray(cfg.queue) ? cfg.queue : [];
  const lastPressed: string = cfg.lastPressed ?? '';
  const pins = (comp as any).pins as {
    row1: number; row2: number; row3: number; row4: number;
    col1: number; col2: number; col3: number; col4: number;
  };
  void pinState;

  const handlePress = (key: string) => {
    pushKeypadKey(comp.id, key);
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div
        className="grid gap-1.5 p-2 rounded-lg border-2 border-slate-700 bg-slate-900"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {keys.slice(0, rows * cols).map((key, idx) => (
          <button
            key={`${key}-${idx}`}
            onClick={() => handlePress(key)}
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-md border-2 font-mono text-sm font-bold transition-all active:scale-90',
              lastPressed === key
                ? 'border-emerald-500 bg-emerald-500 text-white'
                : 'border-slate-600 bg-slate-700 text-slate-100 hover:bg-slate-600'
            )}
          >
            {key}
          </button>
        ))}
      </div>
      <div className="flex w-full items-center justify-between gap-2 text-xs">
        <div className="font-mono">
          <span className="text-muted-foreground">Last:</span>{' '}
          <span className="font-bold text-emerald-600">{lastPressed || '—'}</span>
        </div>
        <div className="font-mono text-muted-foreground">
          Queue: {queue.length}
        </div>
        <button
          onClick={() => clearKeypadQueue(comp.id)}
          className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] hover:bg-accent"
        >
          Clear
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-muted-foreground">
        <div>R1: {pins.row1} · R2: {pins.row2}</div>
        <div>C1: {pins.col1} · C2: {pins.col2}</div>
        <div>R3: {pins.row3} · R4: {pins.row4}</div>
        <div>C3: {pins.col3} · C4: {pins.col4}</div>
      </div>
    </div>
  );
}

// ===== Stepper Motor (28BYJ-48 + ULN2003) =====
function StepperVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const angle = (compState as any)?.config?.angle ?? 0;
  const stepCount = (compState as any)?.config?.stepCount ?? 0;
  const rpm = (compState as any)?.config?.rpm ?? 60;
  const stepsPerRev = (compState as any)?.config?.stepsPerRev ?? 2048;
  const pins = (comp as any).pins as { in1: number; in2: number; in3: number; in4: number };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-20 w-20 items-center justify-center">
        {/* Stepper body */}
        <div className="absolute h-16 w-16 rounded-full border-4 border-slate-600 bg-slate-700 shadow-inner" />
        <div className="absolute h-10 w-10 rounded-full bg-slate-800" />
        {/* Rotor */}
        <div
          className="absolute h-1.5 w-8 origin-left rounded bg-rose-500"
          style={{
            transform: `rotate(${angle - 90}deg)`,
            transformOrigin: 'left center',
            left: '50%',
            top: '50%',
            transition: 'transform 0.1s linear',
          }}
        />
        <div className="absolute h-3 w-3 rounded-full bg-slate-900" />
      </div>
      <div className="flex items-center gap-3 text-xs">
        <span className="font-mono">{angle.toFixed(1)}°</span>
        <span className="font-mono text-muted-foreground">{stepCount} steps</span>
      </div>
      <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-muted-foreground">
        <div>IN1: {pins.in1} · IN2: {pins.in2}</div>
        <div>IN3: {pins.in3} · IN4: {pins.in4}</div>
      </div>
      <div className="text-[9px] text-muted-foreground">
        {stepsPerRev} steps/rev · {rpm} RPM
      </div>
    </div>
  );
}

// ===== NeoPixel LED Strip =====
function NeoPixelVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const setNeoPixelCount = useArduinoStore((s) => s.setNeoPixelCount);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const count = typeof cfg.count === 'number' ? cfg.count : 8;
  const brightness = typeof cfg.brightness === 'number' ? cfg.brightness : 255;
  const pixels: Array<{ r: number; g: number; b: number }> = Array.isArray(cfg.pixels)
    ? cfg.pixels
    : Array.from({ length: count }, () => ({ r: 0, g: 0, b: 0 }));
  const din = (comp as any).pins.din as number;

  const brightFactor = brightness / 255;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-1.5 p-2 rounded-lg border-2 border-slate-700 bg-slate-900">
        {pixels.slice(0, count).map((p, i) => {
          const r = Math.round((p.r ?? 0) * brightFactor);
          const g = Math.round((p.g ?? 0) * brightFactor);
          const b = Math.round((p.b ?? 0) * brightFactor);
          const isOn = r + g + b > 0;
          return (
            <div
              key={i}
              className="h-7 w-7 rounded-full border-2 transition-colors"
              style={{
                backgroundColor: `rgb(${r}, ${g}, ${b})`,
                borderColor: isOn ? `rgba(${r}, ${g}, ${b}, 0.6)` : 'rgb(30, 41, 59)',
                boxShadow: isOn ? `0 0 ${brightness / 16}px 1px rgba(${r}, ${g}, ${b}, 0.6)` : 'none',
              }}
              title={`Pixel ${i}: RGB(${p.r}, ${p.g}, ${p.b})`}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 w-full text-[10px] font-mono text-muted-foreground">
        <span>DIN: pin {din}</span>
        <span>Brightness: {brightness}</span>
      </div>
      <div className="flex items-center gap-2 w-full">
        <Label className="text-[10px] text-muted-foreground shrink-0">Count:</Label>
        <Slider
          value={[count]}
          min={1}
          max={30}
          step={1}
          onValueChange={(v) => setNeoPixelCount(comp.id, v[0])}
          className="flex-1"
        />
        <span className="text-[10px] font-mono w-6 text-right">{count}</span>
      </div>
    </div>
  );
}

// ===== DHT Sensor (DHT11/DHT22) =====
function DhtVisual({ comp }: CardProps) {
  const setDhtReading = useArduinoStore((s) => s.setDhtReading);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const temperature = typeof cfg.temperature === 'number' ? cfg.temperature : 25;
  const humidity = typeof cfg.humidity === 'number' ? cfg.humidity : 50;
  const kind = cfg.kind ?? 'dht11';
  const pin = (comp as any).pins.signal as number;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-3">
        <div className="relative h-12 w-6 rounded-full border-2 border-rose-300 bg-rose-100">
          <div
            className="absolute bottom-0 left-0 right-0 rounded-b-full transition-all"
            style={{
              height: `${Math.max(0, Math.min(100, (temperature + 20) / 1.2))}%`,
              background: `linear-gradient(to top, #ef4444, #f97316, #fbbf24)`,
            }}
          />
        </div>
        <div className="text-center">
          <div className="font-mono text-base font-bold text-rose-600">{temperature.toFixed(1)}°C</div>
          <div className="font-mono text-sm text-cyan-600">{humidity.toFixed(0)}% RH</div>
          <div className="text-[10px] text-muted-foreground">{kind.toUpperCase()}</div>
        </div>
      </div>
      <div>
        <Label className="text-[10px] text-muted-foreground">Suhu (°C): {temperature.toFixed(1)}</Label>
        <Slider
          value={[temperature]}
          min={-20}
          max={80}
          step={0.5}
          onValueChange={(v) => setDhtReading(comp.id, v[0], humidity)}
          className="w-full"
        />
      </div>
      <div>
        <Label className="text-[10px] text-muted-foreground">Kelembaban (%): {humidity.toFixed(0)}</Label>
        <Slider
          value={[humidity]}
          min={0}
          max={100}
          step={1}
          onValueChange={(v) => setDhtReading(comp.id, temperature, v[0])}
          className="w-full"
        />
      </div>
      <div className="text-[10px] font-mono text-muted-foreground">Pin {pin}</div>
    </div>
  );
}

// ===== LCD I2C 20x4 =====
function Lcd2004Visual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const rows = cfg.rows ?? 4;
  const cols = cfg.cols ?? 20;
  const buffer = Array.isArray(cfg.buffer) ? cfg.buffer : Array.from({ length: rows }, () => ' '.repeat(cols));
  const pins = (comp as any).pins as { sda: number; scl: number };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-lg border-4 border-slate-700 bg-emerald-950/80 p-2.5 shadow-inner">
        <div className="flex flex-col gap-1 font-mono text-[10px] leading-tight text-emerald-300" style={{ textShadow: '0 0 3px rgba(110, 231, 135, 0.6)' }}>
          {buffer.slice(0, rows).map((row: string, idx: number) => (
            <div key={idx} className="overflow-hidden whitespace-pre" style={{ width: `${cols * 0.5}rem` }}>
              {row.padEnd(cols).slice(0, cols)}
            </div>
          ))}
        </div>
      </div>
      <div className="text-[10px] text-muted-foreground">
        LCD I2C {cols}×{rows} · SDA=A{pins.sda - 14} SCL=A{pins.scl - 14}
      </div>
    </div>
  );
}

// ===== RFID Reader (RC522) =====
const PRESET_CARDS = [
  { label: '(no card)', uid: '', bytes: [] as number[] },
  { label: 'Card A · 04 5F A2 1B', uid: '04 5F A2 1B', bytes: [0x04, 0x5F, 0xA2, 0x1B] },
  { label: 'Card B · A1 B2 C3 D4', uid: 'A1 B2 C3 D4', bytes: [0xA1, 0xB2, 0xC3, 0xD4] },
  { label: 'Card C · DE AD BE EF', uid: 'DE AD BE EF', bytes: [0xDE, 0xAD, 0xBE, 0xEF] },
  { label: 'Tag 1 · 7A 8B 9C 0D', uid: '7A 8B 9C 0D', bytes: [0x7A, 0x8B, 0x9C, 0x0D] },
];

function RfidVisual({ comp }: CardProps) {
  const setRfidCard = useArduinoStore((s) => s.setRfidCard);
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const currentUid = cfg.cardUid ?? '';
  const pins = (comp as any).pins as {
    ss: number; sck: number; mosi: number; miso: number; rst: number;
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex h-14 w-10 items-center justify-center rounded-md border-2 text-[10px] font-mono text-center transition-all',
            currentUid
              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700'
              : 'border-slate-400 bg-slate-200 text-slate-500'
          )}
        >
          {currentUid ? 'CARD' : 'NO\\nCARD'}
        </div>
        <div className="text-[10px] font-mono text-muted-foreground">
          <div>UID: {currentUid || '—'}</div>
          <div className="mt-1">Bytes: {cfg.cardUidBytes?.length ?? 0}</div>
        </div>
      </div>
      <div className="w-full">
        <Label className="text-[10px] text-muted-foreground">Pilih kartu (simulasi scan):</Label>
        <Select
          value={currentUid || '(no card)'}
          onValueChange={(val) => {
            const card = PRESET_CARDS.find((c) => c.uid === val || (!val && c.uid === '') || (val === '(no card)' && c.uid === ''));
            if (card) setRfidCard(comp.id, card.uid, card.bytes);
          }}
        >
          <SelectTrigger className="h-8 w-full text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRESET_CARDS.map((c) => (
              <SelectItem key={c.label} value={c.uid === '' ? '(no card)' : c.uid} className="text-xs">
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-muted-foreground">
        <div>SS: {pins.ss} · SCK: {pins.sck}</div>
        <div>MOSI: {pins.mosi} · MISO: {pins.miso}</div>
        <div className="col-span-2">RST: {pins.rst}</div>
      </div>
    </div>
  );
}

// ===== RTC DS3231 =====
function RtcVisual({ comp }: CardProps) {
  const setRtcOffset = useArduinoStore((s) => s.setRtcOffset);
  const version = useArduinoStore((s) => s.version);
  void version;
  const [, setTick] = useState(0);
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const offsetMs = (compState as any)?.config?.offsetMs ?? 0;
  const pins = (comp as any).pins as { sda: number; scl: number };

  // Re-render every second so the displayed time updates
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const now = new Date(Date.now() + offsetMs);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const hour = pad(now.getHours());
  const min = pad(now.getMinutes());
  const sec = pad(now.getSeconds());

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-md border-2 border-slate-700 bg-slate-900 p-3 text-center">
        <div className="font-mono text-2xl font-bold text-emerald-300" style={{ textShadow: '0 0 6px rgba(110, 231, 135, 0.6)' }}>
          {hour}:{min}:{sec}
        </div>
        <div className="font-mono text-xs text-emerald-400">
          {year}-{month}-{day}
        </div>
      </div>
      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <Calendar size={11} />
        <span>Offset: {offsetMs / 1000 / 60 / 60 >= 0 ? '+' : ''}{(offsetMs / 1000 / 60 / 60).toFixed(1)}h</span>
      </div>
      <div className="grid grid-cols-2 gap-1 w-full">
        <div className="flex flex-col items-center">
          <Label className="text-[9px] text-muted-foreground">+1 hour</Label>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRtcOffset(comp.id, offsetMs + 60 * 60 * 1000)}
            className="h-6 w-full px-1 text-[10px]"
          >
            +60min
          </Button>
        </div>
        <div className="flex flex-col items-center">
          <Label className="text-[9px] text-muted-foreground">-1 hour</Label>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRtcOffset(comp.id, offsetMs - 60 * 60 * 1000)}
            className="h-6 w-full px-1 text-[10px]"
          >
            -60min
          </Button>
        </div>
      </div>
      <div className="text-[9px] font-mono text-muted-foreground">
        SDA=A{pins.sda - 14} · SCL=A{pins.scl - 14}
      </div>
    </div>
  );
}

// ===== OLED SSD1306 (128x64) =====
function OLEDVisual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const width = typeof cfg.width === 'number' ? cfg.width : 128;
  const height = typeof cfg.height === 'number' ? cfg.height : 64;
  const commands: any[] = Array.isArray(cfg.commands) ? cfg.commands : [];
  const pins = (comp as any).pins as { sda: number; scl: number };
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Render commands to canvas on each update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Scale canvas for crisp rendering (device pixel ratio)
    const dpr = window.devicePixelRatio || 1;
    const displayW = 200;  // display width in CSS pixels
    const displayH = (displayW * height) / width;
    canvas.width = displayW * dpr;
    canvas.height = displayH * dpr;
    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Scale: OLED pixels → display pixels
    const scale = displayW / width;

    // Clear background (black = OFF)
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, displayW, displayH);

    // For 'clear' command, just leave the black background
    // (We process commands in order; if a 'clear' appears, we already cleared above,
    // so we'd re-clear from that point on.)
    let cleared = false;
    for (const cmd of commands) {
      if (cmd.type === 'clear') {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, displayW, displayH);
        cleared = true;
        continue;
      }
      // White = ON (color 1)
      const isOn = cmd.color === 1 || cmd.color === undefined;
      const fill = isOn ? '#9eff7d' : '#000'; // green OLED color
      const stroke = isOn ? '#9eff7d' : '#000';
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      switch (cmd.type) {
        case 'pixel': {
          ctx.fillRect(cmd.x * scale, cmd.y * scale, Math.max(1, scale), Math.max(1, scale));
          break;
        }
        case 'line': {
          ctx.lineWidth = Math.max(1, scale);
          ctx.beginPath();
          ctx.moveTo(cmd.x0 * scale, cmd.y0 * scale);
          ctx.lineTo(cmd.x1 * scale, cmd.y1 * scale);
          ctx.stroke();
          break;
        }
        case 'rect': {
          if (cmd.filled) {
            ctx.fillRect(cmd.x * scale, cmd.y * scale, cmd.w * scale, cmd.h * scale);
          } else {
            ctx.lineWidth = Math.max(1, scale);
            ctx.strokeRect(cmd.x * scale, cmd.y * scale, cmd.w * scale, cmd.h * scale);
          }
          break;
        }
        case 'roundRect': {
          const r = cmd.r * scale;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(cmd.x * scale, cmd.y * scale, cmd.w * scale, cmd.h * scale, r);
          } else {
            ctx.rect(cmd.x * scale, cmd.y * scale, cmd.w * scale, cmd.h * scale);
          }
          if (cmd.filled) ctx.fill();
          else { ctx.lineWidth = Math.max(1, scale); ctx.stroke(); }
          break;
        }
        case 'circle': {
          ctx.beginPath();
          ctx.arc(cmd.x * scale, cmd.y * scale, Math.max(0.5, cmd.r * scale), 0, 2 * Math.PI);
          if (cmd.filled) ctx.fill();
          else { ctx.lineWidth = Math.max(1, scale); ctx.stroke(); }
          break;
        }
        case 'triangle': {
          ctx.beginPath();
          ctx.moveTo(cmd.x0 * scale, cmd.y0 * scale);
          ctx.lineTo(cmd.x1 * scale, cmd.y1 * scale);
          ctx.lineTo(cmd.x2 * scale, cmd.y2 * scale);
          ctx.closePath();
          if (cmd.filled) ctx.fill();
          else { ctx.lineWidth = Math.max(1, scale); ctx.stroke(); }
          break;
        }
        case 'text': {
          // Approximate Adafruit_GFX 6×8 char size at size 1
          const fontSize = Math.max(4, 6 * cmd.size * scale);
          ctx.font = `${fontSize}px ui-monospace, "Geist Mono", "Courier New", monospace`;
          ctx.textBaseline = 'top';
          ctx.fillText(cmd.text, cmd.x * scale, cmd.y * scale);
          break;
        }
        case 'bitmap': {
          // data is byte array, packed as columns (8 pixels per byte)
          const data = Array.isArray(cmd.data) ? cmd.data : [];
          for (let i = 0; i < cmd.w * cmd.h; i++) {
            const byteIdx = Math.floor(i / 8);
            const bit = i % 8;
            if (data[byteIdx] & (1 << bit)) {
              const px = (i % cmd.w) + cmd.x;
              const py = Math.floor(i / cmd.w) + cmd.y;
              if (px < width && py < height) {
                ctx.fillRect(px * scale, py * scale, Math.max(1, scale), Math.max(1, scale));
              }
            }
          }
          break;
        }
      }
    }
    void cleared;
  }, [commands, width, height, version]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-md border-4 border-slate-700 bg-black p-2 shadow-inner">
        <canvas ref={canvasRef} className="block" />
      </div>
      <div className="text-[10px] text-muted-foreground">
        OLED {width}×{height} · SDA=A{pins.sda - 14} SCL=A{pins.scl - 14}
      </div>
    </div>
  );
}

// ===== Rotary Encoder (KY-040) =====
function RotaryVisual({ comp, pinState }: CardProps) {
  const setRotaryRotation = useArduinoStore((s) => s.setRotaryRotation);
  const setRotaryButton = useArduinoStore((s) => s.setRotaryButton);
  const version = useArduinoStore((s) => s.version);
  void version;
  void pinState;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const position = typeof cfg.position === 'number' ? cfg.position : 0;
  const lastDir = cfg.lastClickDirection;
  const pins = (comp as any).pins as { clk: number; dt: number; sw: number };

  // Visual angle: each detent = 30° rotation (KY-040 has ~20 detents per rev = 18°/detent,
  // but we use 30° for more visible feedback)
  const visualAngle = position * 30;

  // Mouse press tracking for SW button
  const handlePress = (e: React.MouseEvent) => {
    e.preventDefault();
    setRotaryButton(comp.id, true);
  };
  const handleRelease = (e: React.MouseEvent) => {
    e.preventDefault();
    setRotaryButton(comp.id, false);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Knob (circular, clickable for SW button) */}
      <button
        onMouseDown={handlePress}
        onMouseUp={handleRelease}
        onMouseLeave={handleRelease}
        onTouchStart={handlePress}
        onTouchEnd={handleRelease}
        className="relative h-20 w-20 rounded-full border-4 border-slate-500 bg-gradient-to-br from-slate-700 to-slate-900 shadow-lg active:scale-95 transition-transform"
        title="Klik untuk tekan tombol (SW pin)"
        style={{
          backgroundImage:
            'repeating-conic-gradient(from 0deg, #475569 0deg 30deg, #334155 30deg 60deg)',
        }}
      >
        {/* Indicator stripe — rotates based on position, pivot at knob's center */}
        <div
          className="absolute left-1/2 top-1/2 h-9 w-1 rounded bg-rose-500"
          style={{
            transformOrigin: 'bottom center',
            transform: `translate(-50%, -100%) rotate(${visualAngle}deg)`,
            transition: 'transform 0.2s ease-out',
          }}
        />
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900" />
      </button>
      <div className="font-mono text-lg font-bold">{position}</div>
      <div className="text-[10px] text-muted-foreground">
        Last: {lastDir || '—'} · CLK={pins.clk} DT={pins.dt} SW={pins.sw}
      </div>
      {/* Rotate buttons */}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setRotaryRotation(comp.id, 'CCW')}
          className="h-7 gap-1 text-xs"
        >
          <ArrowLeft size={12} />
          CCW
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setRotaryRotation(comp.id, 'CW')}
          className="h-7 gap-1 text-xs"
        >
          CW
          <ArrowRight size={12} />
        </Button>
      </div>
    </div>
  );
}

// ===== Joystick Analog (KY-023) =====
function JoystickVisual({ comp, pinState }: CardProps) {
  const setJoystickPosition = useArduinoStore((s) => s.setJoystickPosition);
  const setJoystickButton = useArduinoStore((s) => s.setJoystickButton);
  const version = useArduinoStore((s) => s.version);
  void version;
  void pinState;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const x = typeof cfg.x === 'number' ? cfg.x : 0;
  const y = typeof cfg.y === 'number' ? cfg.y : 0;
  const pressed = !!cfg.pressed;
  const pins = (comp as any).pins as { vrx: number; vry: number; sw: number };

  const padRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromEvent = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const radius = rect.width / 2 - 12; // pad radius minus thumb radius
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > radius) {
      const scale = radius / dist;
      dx *= scale;
      dy *= scale;
    }
    const xPct = Math.round((dx / radius) * 100);
    const yPct = Math.round((dy / radius) * 100);
    setJoystickPosition(comp.id, xPct, yPct);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    updateFromEvent(e.clientX, e.clientY);
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    e.preventDefault();
    updateFromEvent(e.clientX, e.clientY);
  };
  const handleMouseUp = (e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(false);
    // Return to center
    setJoystickPosition(comp.id, 0, 0);
  };
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    setDragging(true);
    const t = e.touches[0];
    updateFromEvent(t.clientX, t.clientY);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!dragging) return;
    e.preventDefault();
    const t = e.touches[0];
    updateFromEvent(t.clientX, t.clientY);
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    setDragging(false);
    setJoystickPosition(comp.id, 0, 0);
  };

  // For SW button: just tap the joystick to toggle (or hold)
  const handlePadPress = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setJoystickButton(comp.id, true);
  };
  const handlePadRelease = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setJoystickButton(comp.id, false);
  };

  // Thumb position in pixels (within pad)
  const thumbOffsetX = (x / 100) * 36; // 36px max offset (radius - thumb radius)
  const thumbOffsetY = (y / 100) * 36;
  const vrxAnalog = Math.round(512 + (x / 100) * 511);
  const vryAnalog = Math.round(512 + (y / 100) * 511);

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={padRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={handlePadPress}
        className="relative h-28 w-28 cursor-pointer rounded-full border-2 border-slate-400 bg-slate-200 touch-none"
      >
        {/* Center cross */}
        <div className="absolute left-1/2 top-1/2 h-px w-20 -translate-x-1/2 -translate-y-1/2 bg-slate-400" />
        <div className="absolute left-1/2 top-1/2 h-20 w-px -translate-x-1/2 -translate-y-1/2 bg-slate-400" />
        {/* Thumbstick */}
        <div
          className={cn(
            'absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md transition-transform',
            pressed
              ? 'border-emerald-600 bg-emerald-500'
              : 'border-slate-600 bg-slate-500'
          )}
          style={{
            transform: `translate(calc(-50% + ${thumbOffsetX}px), calc(-50% + ${thumbOffsetY}px))`,
          }}
          onMouseDown={handlePadPress}
          onMouseUp={handlePadRelease}
          onMouseLeave={handlePadRelease}
        />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono">
        <div>X: <span className="font-bold text-emerald-600">{x}</span> <span className="text-muted-foreground">(VRx={vrxAnalog})</span></div>
        <div>Y: <span className="font-bold text-emerald-600">{y}</span> <span className="text-muted-foreground">(VRy={vryAnalog})</span></div>
        <div className="col-span-2">
          SW: <span className={cn('font-bold', pressed ? 'text-rose-600' : 'text-muted-foreground')}>{pressed ? 'PRESSED' : 'released'}</span>
        </div>
        <div className="col-span-2 text-muted-foreground">VRx=A{pins.vrx - 14} VRy=A{pins.vry - 14} SW={pins.sw}</div>
      </div>
      <div className="text-[10px] text-muted-foreground">
        Drag thumb / Double-click for button
      </div>
    </div>
  );
}

// ===== Traffic Light (3 LEDs) =====
function TrafficLightVisual({ comp, pinState }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const pins = (comp as any).pins as { red: number; yellow: number; green: number };
  const redOn = pinState[pins.red]?.digitalValue === 1;
  const yellowOn = pinState[pins.yellow]?.digitalValue === 1;
  const greenOn = pinState[pins.green]?.digitalValue === 1;

  const ledStyle = (on: boolean, color: string) => ({
    backgroundColor: on ? color : '#1e293b',
    boxShadow: on ? `0 0 12px 4px ${color}cc, inset 0 0 4px rgba(255,255,255,0.4)` : 'inset 0 0 4px rgba(0,0,0,0.4)',
    border: `2px solid ${on ? color : '#475569'}`,
  });

  return (
    <div className="flex items-center gap-4">
      <div className="flex flex-col items-center gap-1.5 rounded-lg border-4 border-slate-700 bg-slate-900 p-2">
        <div className="h-8 w-8 rounded-full transition-all duration-75" style={ledStyle(redOn, '#ef4444')} title={`Red pin ${pins.red}`} />
        <div className="h-8 w-8 rounded-full transition-all duration-75" style={ledStyle(yellowOn, '#fbbf24')} title={`Yellow pin ${pins.yellow}`} />
        <div className="h-8 w-8 rounded-full transition-all duration-75" style={ledStyle(greenOn, '#22c55e')} title={`Green pin ${pins.green}`} />
      </div>
      <div className="text-[10px] font-mono text-muted-foreground">
        <div>Red: pin {pins.red} <span className={redOn ? 'text-rose-500 font-bold' : ''}>{redOn ? '● ON' : '○ off'}</span></div>
        <div>Yellow: pin {pins.yellow} <span className={yellowOn ? 'text-amber-500 font-bold' : ''}>{yellowOn ? '● ON' : '○ off'}</span></div>
        <div>Green: pin {pins.green} <span className={greenOn ? 'text-emerald-500 font-bold' : ''}>{greenOn ? '● ON' : '○ off'}</span></div>
      </div>
    </div>
  );
}

// ===== NEMA17 Stepper (A4988 driver) =====
function Nema17Visual({ comp }: CardProps) {
  const version = useArduinoStore((s) => s.version);
  void version;
  const compState = useArduinoStore((s) => s.components.find((c) => c.id === comp.id));
  const cfg = (compState as any)?.config ?? {};
  const angle = typeof cfg.angle === 'number' ? cfg.angle : 0;
  const stepCount = typeof cfg.stepCount === 'number' ? cfg.stepCount : 0;
  const enabled = !!cfg.enabled;
  const stepsPerRev = typeof cfg.stepsPerRev === 'number' ? cfg.stepsPerRev : 200;
  const pins = (comp as any).pins as { step: number; dir: number; enable: number };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-20 w-20 items-center justify-center">
        {/* Motor body (square, like NEMA17) */}
        <div className={cn(
          'absolute h-16 w-16 border-4 shadow-inner',
          enabled ? 'border-slate-600 bg-slate-700' : 'border-slate-700 bg-slate-800'
        )} style={{ borderRadius: '4px' }} />
        <div className="absolute h-10 w-10 rounded-full bg-slate-800" />
        {/* Shaft indicator (rotating) — NO CSS transition to avoid jitter on rapid updates */}
        <div
          className={cn(
            'absolute h-1.5 w-8 origin-left rounded',
            enabled ? 'bg-rose-500' : 'bg-slate-600'
          )}
          style={{
            transform: `rotate(${angle - 90}deg)`,
            transformOrigin: 'left center',
            left: '50%',
            top: '50%',
          }}
        />
        <div className="absolute h-3 w-3 rounded-full bg-slate-900" />
      </div>
      <div className="flex items-center gap-3 text-xs">
        <span className="font-mono">{((((angle % 360) + 360) % 360) || 0).toFixed(1)}°</span>
        <span className="font-mono text-muted-foreground">{stepCount} steps</span>
      </div>
      <div className="flex items-center gap-2 text-[10px]">
        <span
          className={cn(
            'inline-block h-2 w-2 rounded-full',
            enabled ? 'bg-emerald-500' : 'bg-slate-600'
          )}
        />
        <span className={cn('font-mono', enabled ? 'text-emerald-600' : 'text-muted-foreground')}>
          {enabled ? 'ENABLED' : 'disabled'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1 text-[9px] font-mono text-muted-foreground">
        <div>STEP: {pins.step}</div>
        <div>DIR: {pins.dir}</div>
        <div className="col-span-2">ENABLE: {pins.enable}</div>
      </div>
      <div className="text-[9px] text-muted-foreground">
        {stepsPerRev} steps/rev · 1.8°/step
      </div>
    </div>
  );
}

void useRef;
void useEffect;
