'use client';

import { useArduinoStore } from '@/store/arduino-store';
import { PWM_PINS, TOTAL_PINS } from '@/lib/arduino/simulator';
import { cn } from '@/lib/utils';

// Pin labels for Arduino Uno
const DIGITAL_PINS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const ANALOG_PINS = [14, 15, 16, 17, 18, 19]; // A0..A5

function pinLabel(pin: number): string {
  if (pin >= 14 && pin <= 19) return `A${pin - 14}`;
  return String(pin);
}

export function ArduinoBoard() {
  // Subscribe to version so we re-render on every sim tick
  const version = useArduinoStore((s) => s.version);
  const pinState = useArduinoStore((s) => s.pinState);
  // Reference version to avoid unused warning
  void version;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border-2 border-emerald-700/40 bg-emerald-950/40 p-3 shadow-inner">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Arduino Uno
            </span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
              ATmega328P
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_2px] shadow-emerald-400/50" />
            <span className="font-mono text-[10px] text-emerald-300/80">ON</span>
          </div>
        </div>

        {/* Board */}
        <div className="relative overflow-hidden rounded-md bg-gradient-to-br from-emerald-700/30 to-emerald-900/50 p-3">
          {/* Top pin header — Digital */}
          <div className="mb-2 flex items-center justify-center gap-[2px] rounded-sm bg-emerald-950/80 p-1.5">
            {DIGITAL_PINS.map((pin) => {
              const st = pinState[pin];
              const isPwm = PWM_PINS.has(pin);
              return (
                <PinSlot
                  key={pin}
                  pin={pin}
                  label={pinLabel(pin)}
                  state={st}
                  isPwm={isPwm}
                />
              );
            })}
          </div>

          {/* Middle row: USB + chip + power */}
          <div className="mb-2 flex items-stretch gap-2">
            <div className="flex w-14 flex-col items-center justify-center rounded-sm bg-slate-700/60 px-1 py-2 text-[9px] font-mono text-slate-200">
              <div className="mb-1 h-3 w-7 rounded-sm bg-slate-500" />
              USB
            </div>
            <div className="flex flex-1 flex-col items-center justify-center rounded-md bg-slate-900/80 p-1.5 text-center">
              <div className="font-mono text-[9px] text-slate-400">ATmega328P</div>
              <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-slate-700/60 px-1.5 py-0.5">
                <LedIndicator pin={13} pinState={pinState} color="#22c55e" tiny />
                <span className="font-mono text-[8px] text-slate-300">L</span>
              </div>
            </div>
            <div className="flex w-14 flex-col items-center justify-center rounded-sm bg-slate-700/60 px-1 py-2 text-[9px] font-mono text-slate-200">
              PWR
            </div>
          </div>

          {/* Bottom pin header — Power + Analog */}
          <div className="flex items-stretch gap-2">
            <div className="flex items-center justify-center gap-[2px] rounded-sm bg-emerald-950/80 p-1.5">
              {['VIN', 'GND', 'GND', '5V', '3.3V', 'RESET'].map((label, idx) => (
                <div
                  key={`${label}-${idx}`}
                  className="flex h-6 w-7 items-center justify-center rounded-sm bg-slate-800 font-mono text-[7px] text-slate-300"
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="flex flex-1 items-center justify-center gap-[2px] rounded-sm bg-emerald-950/80 p-1.5">
              {ANALOG_PINS.slice()
                .reverse()
                .map((pin) => {
                  const st = pinState[pin];
                  return (
                    <PinSlot
                      key={pin}
                      pin={pin}
                      label={pinLabel(pin)}
                      state={st}
                      isAnalog
                    />
                  );
                })}
            </div>
          </div>
        </div>

        {/* PWM legend */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-emerald-500" /> HIGH
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-slate-700" /> LOW
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm bg-emerald-500/40" /> PWM (brightness)
          </span>
          <span className="flex items-center gap-1">
            <span className="font-mono text-emerald-400">~</span> Pin PWM
          </span>
          <span className="flex items-center gap-1">
            <span className="font-mono text-amber-400">⌁</span> INPUT/PULLUP
          </span>
        </div>
      </div>
    </div>
  );
}

interface PinSlotProps {
  pin: number;
  label: string;
  state: {
    mode: string | null;
    digitalValue: number;
    pwmValue: number;
    analogValue: number;
  };
  isPwm?: boolean;
  isAnalog?: boolean;
}

function PinSlot({ pin, label, state, isPwm, isAnalog }: PinSlotProps) {
  const mode = state.mode;
  const isOutput = mode === 'OUTPUT';
  const isInput = mode === 'INPUT' || mode === 'INPUT_PULLUP';
  const value = state.digitalValue;
  const pwm = state.pwmValue;
  const analog = state.analogValue;

  const bg = (() => {
    if (mode === 'INPUT_PULLUP') {
      return 'bg-amber-500/70';
    }
    if (mode === 'INPUT') {
      return value ? 'bg-emerald-500/70' : 'bg-slate-700';
    }
    if (isOutput) {
      if (isPwm && pwm > 0 && pwm < 255) {
        return 'bg-emerald-500/40';
      }
      return value ? 'bg-emerald-500' : 'bg-slate-800';
    }
    return 'bg-slate-800';
  })();

  const style = isOutput && isPwm && pwm > 0 && pwm < 255
    ? { opacity: pwm / 255, boxShadow: `0 0 ${pwm / 32}px 0 rgba(34, 197, 94, 0.6)` }
    : undefined;

  const pwmGlow = isOutput && value > 0 && (!isPwm || pwm === 255 || pwm === 0)
    ? 'shadow-[0_0_8px_2px_rgba(34,197,94,0.5)]'
    : '';

  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="font-mono text-[8px] font-semibold text-muted-foreground">{label}</div>
      <div
        className={cn(
          'h-5 w-5 rounded-sm border border-slate-600 transition-all duration-75',
          bg,
          pwmGlow
        )}
        style={style}
        title={`Pin ${label}${mode ? ` | ${mode}` : ''}${
          isOutput ? ` | DIGITAL: ${value}` : ''
        }${isPwm && isOutput ? ` | PWM: ${pwm}` : ''}${
          isAnalog ? ` | ANALOG: ${analog}` : ''
        }`}
      >
        {isPwm && (
          <span className="absolute -translate-x-[1px] -translate-y-[7px] font-mono text-[8px] text-emerald-400">
            ~
          </span>
        )}
      </div>
      <div className="font-mono text-[7px] text-muted-foreground/70">
        {mode ? (mode === 'INPUT_PULLUP' ? 'PU' : mode?.[0] ?? '?') : '—'}
      </div>
    </div>
  );
}

interface LedIndicatorProps {
  pin: number;
  pinState: Array<{
    mode: string | null;
    digitalValue: number;
    pwmValue: number;
    analogValue: number;
  }>;
  color: string;
  tiny?: boolean;
}

function LedIndicator({ pin, pinState, color, tiny }: LedIndicatorProps) {
  const st = pinState[pin];
  if (!st) return null;
  const value = st.digitalValue;
  const pwm = st.pwmValue;
  const brightness = st.mode === 'OUTPUT' && PWM_PINS.has(pin) ? pwm / 255 : value;
  return (
    <span
      className={tiny ? 'inline-block h-2 w-2 rounded-full' : 'inline-block h-3 w-3 rounded-full'}
      style={{
        backgroundColor: color,
        opacity: brightness,
        boxShadow:
          brightness > 0
            ? `0 0 ${brightness * 8}px ${brightness * 2}px ${color}cc`
            : 'none',
      }}
    />
  );
}

void TOTAL_PINS;
