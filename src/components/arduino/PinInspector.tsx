'use client';

import { useArduinoStore } from '@/store/arduino-store';
import { PWM_PINS } from '@/lib/arduino/simulator';
import { cn } from '@/lib/utils';

const DIGITAL_PINS = Array.from({ length: 14 }, (_, i) => i);
const ANALOG_PINS = Array.from({ length: 6 }, (_, i) => 14 + i);

function pinLabel(pin: number): string {
  if (pin >= 14 && pin <= 19) return `A${pin - 14}`;
  return String(pin);
}

export function PinInspector() {
  const version = useArduinoStore((s) => s.version);
  void version;
  const pinState = useArduinoStore((s) => s.pinState);

  return (
    <div className="rounded-lg border bg-card">
      <div className="border-b bg-muted/40 px-3 py-2">
        <div className="text-sm font-semibold">Pin Inspector</div>
        <div className="text-[10px] text-muted-foreground">
          Status real-time semua pin Arduino Uno
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-muted/40">
        {/* Digital pins */}
        <div className="bg-card p-2">
          <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
            Digital (0-13)
          </div>
          <div className="grid grid-cols-2 gap-0.5">
            {DIGITAL_PINS.map((pin) => (
              <PinRow key={pin} pin={pin} state={pinState[pin]} />
            ))}
          </div>
        </div>

        {/* Analog pins */}
        <div className="bg-card p-2">
          <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
            Analog (A0-A5)
          </div>
          <div className="grid grid-cols-2 gap-0.5">
            {ANALOG_PINS.map((pin) => (
              <PinRow key={pin} pin={pin} state={pinState[pin]} isAnalog />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PinRowProps {
  pin: number;
  state: {
    mode: string | null;
    digitalValue: number;
    pwmValue: number;
    analogValue: number;
  };
  isAnalog?: boolean;
}

function PinRow({ pin, state, isAnalog }: PinRowProps) {
  const mode = state?.mode ?? null;
  const isPwm = PWM_PINS.has(pin);
  const value = state?.digitalValue ?? 0;
  const pwm = state?.pwmValue ?? 0;
  const analog = state?.analogValue ?? 0;

  const dot = (() => {
    if (!mode) return 'bg-slate-700';
    if (mode === 'INPUT_PULLUP') return 'bg-amber-500';
    if (mode === 'INPUT') return value ? 'bg-emerald-500' : 'bg-slate-600';
    // OUTPUT
    if (isPwm && pwm > 0 && pwm < 255) {
      return 'bg-emerald-500/40';
    }
    return value ? 'bg-emerald-500' : 'bg-slate-800';
  })();

  return (
    <div
      className="flex items-center justify-between gap-1 rounded-sm px-1 py-0.5 text-[10px] font-mono"
      title={`Pin ${pinLabel(pin)}: mode=${mode ?? 'unset'}, value=${value}, pwm=${pwm}, analog=${analog}`}
    >
      <span className="flex items-center gap-1">
        <span className={cn('h-2 w-2 rounded-sm', dot)} />
        <span className={cn(isPwm && 'text-emerald-500')}>
          {pinLabel(pin)}
          {isPwm && <span className="text-emerald-500">~</span>}
        </span>
      </span>
      <span className="text-muted-foreground">
        {!mode
          ? '—'
          : isAnalog && (mode === 'INPUT' || mode === 'INPUT_PULLUP')
          ? `${analog}`
          : mode === 'OUTPUT' && isPwm && pwm > 0 && pwm < 255
          ? `PWM${pwm}`
          : `${value}`}
      </span>
    </div>
  );
}
