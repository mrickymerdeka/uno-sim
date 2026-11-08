'use client';

import { CodeEditor } from '@/components/arduino/CodeEditor';
import { ArduinoBoard } from '@/components/arduino/ArduinoBoard';
import { ComponentsPanel } from '@/components/arduino/ComponentsPanel';
import { SerialMonitor } from '@/components/arduino/SerialMonitor';
import { ControlPanel } from '@/components/arduino/ControlPanel';
import { PinInspector } from '@/components/arduino/PinInspector';
import { ExamplesList } from '@/components/arduino/ExamplesList';
import { useArduinoStore } from '@/store/arduino-store';
import { Cpu, Github, Zap } from 'lucide-react';
import { useEffect } from 'react';

export default function Home() {
  // Auto-load the default example (blink) on first mount so components are present
  const activeExampleId = useArduinoStore((s) => s.activeExampleId);
  const loadExample = useArduinoStore((s) => s.loadExample);

  useEffect(() => {
    if (!activeExampleId) {
      loadExample('blink');
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
                <Cpu size={18} />
              </div>
              <Zap
                size={12}
                className="absolute -right-1 -top-1 fill-amber-400 text-amber-500"
              />
            </div>
            <div className="flex flex-col">
              <h1 className="text-sm font-bold leading-tight">Arduino Uno Simulator By Mr.Merdeka</h1>
              <p className="text-[10px] text-muted-foreground">
                Tulis, jalankan, dan uji sketch Arduino langsung di browser
              </p>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <ExamplesList />
            <a
              href="https://docs.arduino.cc/learn/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-md border px-2 py-1 text-[10px] text-muted-foreground hover:bg-accent sm:flex"
            >
              <Github size={11} />
              Arduino Docs
            </a>
          </div>
        </div>
      </header>

      {/* Control panel (full width) */}
      <div className="border-b bg-background/80">
        <div className="mx-auto max-w-[1800px] px-4 py-2">
          <ControlPanel />
        </div>
      </div>

      {/* Main grid */}
      <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-4 p-4 lg:grid lg:grid-cols-[minmax(380px,1fr)_minmax(420px,1.2fr)_minmax(360px,1fr)]">
        {/* Left column: code editor + serial monitor */}
        <section className="flex min-h-[600px] flex-col gap-4 lg:min-h-0">
          <div className="flex min-h-[400px] flex-1 flex-col lg:min-h-0">
            <CodeEditor />
          </div>
          <div className="h-[280px] shrink-0">
            <SerialMonitor />
          </div>
        </section>

        {/* Middle column: board + pin inspector */}
        <section className="flex flex-col gap-4">
          <ArduinoBoard />
          <PinInspector />
        </section>

        {/* Right column: components panel */}
        <section className="flex min-h-[500px] flex-col lg:min-h-0">
          <div className="min-h-[500px] flex-1 lg:min-h-0">
            <ComponentsPanel />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t bg-background/80">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] text-muted-foreground">
          <span>
            Dibangun dengan Next.js · Simulator subset Arduino C++ untuk tujuan edukasi.
          </span>
          <span className="font-mono">Pin PWM: ~3, ~5, ~6, ~9, ~10, ~11</span>
        </div>
      </footer>
    </div>
  );
}
