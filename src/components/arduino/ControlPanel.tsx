'use client';

import { useArduinoStore } from '@/store/arduino-store';
import { Button } from '@/components/ui/button';
import { Play, Square, RotateCcw, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

const SPEEDS = [0.25, 0.5, 1, 2, 5, 10];

export function ControlPanel() {
  const status = useArduinoStore((s) => s.status);
  const speed = useArduinoStore((s) => s.speed);
  const loopCount = useArduinoStore((s) => s.loopCount);
  const millis = useArduinoStore((s) => s.millis);
  const run = useArduinoStore((s) => s.run);
  const stop = useArduinoStore((s) => s.stop);
  const reset = useArduinoStore((s) => s.reset);
  const setSpeed = useArduinoStore((s) => s.setSpeed);

  const isRunning = status.state === 'running';
  const isError = status.state === 'error';

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={isRunning ? 'secondary' : 'default'}
          onClick={() => (isRunning ? stop() : run())}
          className={cn(
            'gap-1.5',
            isRunning
              ? 'bg-amber-500 text-white hover:bg-amber-600'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          )}
        >
          {isRunning ? <Square size={14} /> : <Play size={14} />}
          {isRunning ? 'Stop' : 'Run'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={reset}
          className="gap-1.5"
          disabled={isRunning}
        >
          <RotateCcw size={14} />
          Reset
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Speed:</span>
          <Select value={String(speed)} onValueChange={(v) => setSpeed(parseFloat(v))}>
            <SelectTrigger className="h-8 w-20 gap-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPEEDS.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s}×
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
        {isRunning ? (
          <>
            <Loader2 size={14} className="animate-spin text-emerald-500" />
            <span className="font-mono text-emerald-600">Running</span>
          </>
        ) : isError ? (
          <>
            <AlertCircle size={14} className="text-rose-500" />
            <span className="font-mono text-rose-600">Error</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={14} className="text-slate-400" />
            <span className="font-mono text-muted-foreground">
              {status.state === 'idle' ? 'Ready' : status.state}
            </span>
          </>
        )}
        <span className="ml-auto font-mono text-muted-foreground">
          {loopCount > 0 && (
            <>
              loops: {loopCount.toLocaleString()} · t: {(millis / 1000).toFixed(1)}s
            </>
          )}
        </span>
      </div>

      {isError && status.error && (
        <pre className="max-h-32 overflow-auto rounded-md bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {status.error}
        </pre>
      )}
    </div>
  );
}
