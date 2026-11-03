'use client';

import { useEffect, useRef, useState } from 'react';
import { useArduinoStore } from '@/store/arduino-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Trash2, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SerialMonitor() {
  const serial = useArduinoStore((s) => s.serial);
  const serialInput = useArduinoStore((s) => s.serialInput);
  const setSerialInput = useArduinoStore((s) => s.setSerialInput);
  const sendSerialInput = useArduinoStore((s) => s.sendSerialInput);
  const clearSerial = useArduinoStore((s) => s.clearSerial);
  const sim = useArduinoStore((s) => s.sim);
  const version = useArduinoStore((s) => s.version);
  void version;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [lineEnd, setLineEnd] = useState(0);
  const [newlineCount, setNewlineCount] = useState(0);

  // Render serial lines as a continuous text (so print() without newline continues the line)
  const rendered = (() => {
    let html = '';
    for (const line of serial) {
      const escaped = line.text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      if (line.newline) {
        html += escaped + '\n';
      } else {
        html += escaped;
      }
    }
    return html;
  })();

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [rendered, autoScroll]);

  const handleSend = () => {
    sendSerialInput();
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  const baud = sim?.serialBaud ?? 9600;

  return (
    <div className="flex h-full flex-col rounded-lg border bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-slate-700/50 bg-[#161b22] px-3 py-2">
        <div className="flex items-center gap-2">
          <Terminal size={14} className="text-slate-400" />
          <span className="font-mono text-xs text-slate-300">Serial Monitor</span>
          <span className="rounded bg-slate-700/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {baud} baud
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-[10px] text-slate-400">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="h-3 w-3"
            />
            auto-scroll
          </label>
          <Button
            size="sm"
            variant="ghost"
            onClick={clearSerial}
            className="h-6 gap-1 px-2 text-[10px]"
          >
            <Trash2 size={11} />
            Clear
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed text-emerald-300"
        style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
      >
        {rendered || (
          <span className="text-slate-600">{'// Output Serial akan muncul di sini...'}</span>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-slate-700/50 bg-[#161b22] p-2">
        <Input
          value={serialInput}
          onChange={(e) => setSerialInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          placeholder="Ketik teks untuk dikirim ke Arduino..."
          className="h-8 border-slate-700 bg-[#0d1117] font-mono text-xs text-slate-200"
        />
        <Button
          size="sm"
          onClick={handleSend}
          className="h-8 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Send size={12} />
          Kirim
        </Button>
      </div>
    </div>
  );
}
