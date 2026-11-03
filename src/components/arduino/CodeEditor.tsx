'use client';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useArduinoStore } from '@/store/arduino-store';

// Simple Arduino C++ syntax highlighter
// Returns HTML string with spans wrapping tokens.

const KEYWORDS = new Set([
  'void', 'int', 'float', 'double', 'char', 'byte', 'long', 'short',
  'unsigned', 'signed', 'bool', 'boolean', 'String', 'auto', 'const',
  'static', 'volatile', 'if', 'else', 'for', 'while', 'do', 'switch',
  'case', 'break', 'continue', 'return', 'default', 'struct', 'class',
  'public', 'private', 'protected', 'new', 'delete', 'this', 'true',
  'false', 'NULL', 'null', 'sizeof', 'enum', 'typedef', 'using',
  'namespace', 'template', 'throw', 'try', 'catch', 'operator',
]);

const ARDUINO_API = new Set([
  'setup', 'loop', 'pinMode', 'digitalWrite', 'digitalRead', 'analogWrite',
  'analogRead', 'delay', 'delayMicroseconds', 'millis', 'micros', 'map',
  'constrain', 'random', 'randomSeed', 'tone', 'noTone', 'pulseIn',
  'attachInterrupt', 'detachInterrupt', 'shiftIn', 'shiftOut', 'min',
  'max', 'abs', 'pow', 'sqrt', 'sin', 'cos', 'tan', 'atan', 'atan2',
  'acos', 'asin', 'ceil', 'floor', 'round', 'exp', 'log', 'sq', 'radians',
  'degrees', 'Serial', 'Servo', 'LiquidCrystal', 'Wire', 'SPI', 'EEPROM',
  'String', 'bitRead', 'bitSet', 'bitClear', 'bitWrite', 'bit', 'lowByte',
  'highByte', 'yield', 'noInterrupts', 'interrupts',
  'available', 'begin', 'end', 'read', 'write', 'print', 'println',
  'peek', 'flush', 'parseInt', 'parseFloat', 'find', 'setTimeout',
  'readString', 'readStringUntil', 'readBytes', 'readBytesUntil',
  'availableForWrite', 'attach', 'detach', 'writeMicroseconds', 'read',
  'clear', 'cursor', 'noCursor', 'blink', 'noBlink', 'setCursor', 'home',
  'display', 'noDisplay', 'autoscroll', 'noAutoscroll',
  'scrollDisplayLeft', 'scrollDisplayRight', 'leftToRight', 'rightToLeft',
  'beginTransmission', 'endTransmission', 'requestFrom', 'setClock',
  'onReceive', 'onRequest',
]);

const CONSTANTS = new Set([
  'HIGH', 'LOW', 'OUTPUT', 'INPUT', 'INPUT_PULLUP', 'LED_BUILTIN',
  'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'PI', 'HALF_PI', 'TWO_PI',
  'DEG_TO_RAD', 'RAD_TO_DEG', 'SERIAL', 'LSBFIRST', 'MSBFIRST',
  'INTERNAL', 'DEFAULT', 'EXTERNAL', 'BIN', 'DEC', 'OCT', 'HEX',
  'CHANGE', 'FALLING', 'RISING', 'CEILING', 'FLOOR', 'ROUND', 'WHOLE',
  'F_CPU', 'NAN', 'INFINITY',
]);

interface Token {
  type: 'keyword' | 'api' | 'constant' | 'string' | 'comment' | 'number' | 'preproc' | 'punct' | 'ws' | 'ident' | 'newline';
  value: string;
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const ch2 = src.slice(i, i + 2);

    // Newline
    if (ch === '\n') {
      tokens.push({ type: 'newline', value: '\n' });
      i++;
      continue;
    }
    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let ws = '';
      while (i < src.length && (src[i] === ' ' || src[i] === '\t' || src[i] === '\r')) {
        ws += src[i];
        i++;
      }
      tokens.push({ type: 'ws', value: ws });
      continue;
    }
    // Preprocessor
    if (ch === '#') {
      let line = '';
      while (i < src.length && src[i] !== '\n') {
        line += src[i];
        i++;
      }
      tokens.push({ type: 'preproc', value: line });
      continue;
    }
    // Comments
    if (ch2 === '//') {
      let c = '';
      while (i < src.length && src[i] !== '\n') {
        c += src[i];
        i++;
      }
      tokens.push({ type: 'comment', value: c });
      continue;
    }
    if (ch2 === '/*') {
      let c = '/*';
      i += 2;
      while (i < src.length && src.slice(i, i + 2) !== '*/') {
        c += src[i];
        i++;
      }
      if (i < src.length) {
        c += '*/';
        i += 2;
      }
      tokens.push({ type: 'comment', value: c });
      continue;
    }
    // String
    if (ch === '"') {
      let s = '"';
      i++;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\' && i + 1 < src.length) {
          s += src[i] + src[i + 1];
          i += 2;
        } else {
          s += src[i];
          i++;
        }
      }
      if (i < src.length) {
        s += '"';
        i++;
      }
      tokens.push({ type: 'string', value: s });
      continue;
    }
    if (ch === "'") {
      let s = "'";
      i++;
      while (i < src.length && src[i] !== "'") {
        if (src[i] === '\\' && i + 1 < src.length) {
          s += src[i] + src[i + 1];
          i += 2;
        } else {
          s += src[i];
          i++;
        }
      }
      if (i < src.length) {
        s += "'";
        i++;
      }
      tokens.push({ type: 'string', value: s });
      continue;
    }
    // Number
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let n = '';
      // 0x, 0b
      if (ch === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X' || src[i + 1] === 'b' || src[i + 1] === 'B')) {
        n = src[i] + src[i + 1];
        i += 2;
        while (i < src.length && /[0-9a-fA-F]/.test(src[i])) {
          n += src[i];
          i++;
        }
      } else {
        while (i < src.length && /[0-9.]/.test(src[i])) {
          n += src[i];
          i++;
        }
        // exponent
        if (src[i] === 'e' || src[i] === 'E') {
          n += src[i++];
          if (src[i] === '+' || src[i] === '-') n += src[i++];
          while (i < src.length && /[0-9]/.test(src[i])) n += src[i++];
        }
      }
      // suffixes L, UL, u
      while (i < src.length && /[uUlLfF]/.test(src[i])) {
        n += src[i];
        i++;
      }
      tokens.push({ type: 'number', value: n });
      continue;
    }
    // Identifier
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) {
        id += src[i];
        i++;
      }
      if (KEYWORDS.has(id)) tokens.push({ type: 'keyword', value: id });
      else if (CONSTANTS.has(id)) tokens.push({ type: 'constant', value: id });
      else if (ARDUINO_API.has(id)) tokens.push({ type: 'api', value: id });
      else tokens.push({ type: 'ident', value: id });
      continue;
    }
    // Punctuation
    if (/[{}()\[\];,.<>+\-*/%&|^!~?:=]/.test(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }
    // Fallback
    tokens.push({ type: 'ident', value: ch });
    i++;
  }
  return tokens;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderTokens(tokens: Token[]): string {
  let out = '';
  for (const t of tokens) {
    const v = escapeHtml(t.value);
    switch (t.type) {
      case 'keyword':
        out += `<span style="color:#f472b6">${v}</span>`;
        break;
      case 'api':
        out += `<span style="color:#22d3ee">${v}</span>`;
        break;
      case 'constant':
        out += `<span style="color:#fb923c">${v}</span>`;
        break;
      case 'string':
        out += `<span style="color:#4ade80">${v}</span>`;
        break;
      case 'comment':
        // NOTE: don't use italic — italic characters have different widths
        // than regular characters, which breaks cursor alignment.
        out += `<span style="color:#64748b">${v}</span>`;
        break;
      case 'number':
        out += `<span style="color:#fcd34d">${v}</span>`;
        break;
      case 'preproc':
        out += `<span style="color:#c084fc">${v}</span>`;
        break;
      case 'punct':
        out += `<span style="color:#cbd5e1">${v}</span>`;
        break;
      case 'newline':
        out += '\n';
        break;
      default:
        out += v;
    }
  }
  return out;
}

export function CodeEditor() {
  const code = useArduinoStore((s) => s.code);
  const setCode = useArduinoStore((s) => s.setCode);
  const status = useArduinoStore((s) => s.status);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const [localCode, setLocalCode] = useState(code);

  // Sync external code (e.g., loading example) into localCode
  useEffect(() => {
    setLocalCode(code);
  }, [code]);

  const lineCount = useMemo(() => localCode.split('\n').length, [localCode]);
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount + 1 }, (_, i) => i + 1).join('\n'),
    [lineCount]
  );

  const highlighted = useMemo(() => {
    const tokens = tokenize(localCode);
    return renderTokens(tokens);
  }, [localCode]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const v = e.target.value;
      setLocalCode(v);
      setCode(v);
    },
    [setCode]
  );

  const handleScroll = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (lineRef.current) {
      lineRef.current.scrollTop = ta.scrollTop;
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Tab key → insert 2 spaces
      if (e.key === 'Tab') {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const v = ta.value;
        const next = v.slice(0, start) + '  ' + v.slice(end);
        setLocalCode(next);
        setCode(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + 2;
        });
      }
      // Ctrl/Cmd+Enter → Run
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        const store = useArduinoStore.getState();
        if (!store.sim?.running) {
          store.run();
        } else {
          store.stop();
        }
      }
    },
    [setCode]
  );

  const isRunning = status.state === 'running';
  const isError = status.state === 'error';

  // Shared style object — IDENTICAL properties on both textarea and pre
  // to ensure cursor position matches the highlighted text position.
  // Critical: same fontFamily, fontSize, lineHeight, padding, margin,
  // border, letterSpacing, wordSpacing, tabSize, whiteSpace, wordWrap.
  const sharedStyle: React.CSSProperties = {
    fontFamily: 'var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    fontSize: '12px',
    lineHeight: '18px', // exactly 18px (matches leading-[1.5] × text-xs=12px)
    padding: '12px 16px',
    margin: 0,
    border: 0,
    letterSpacing: 0,
    wordSpacing: 0,
    textIndent: 0,
    tabSize: 2,
    whiteSpace: 'pre-wrap',
    wordWrap: 'break-word',
    overflowWrap: 'break-word',
    fontFeatureSettings: 'normal',
    fontVariantLigatures: 'none',
    WebkitFontSmoothing: 'subpixel-antialiased',
    MozOsxFontSmoothing: 'grayscale',
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border bg-[#0d1117]">
      {/* Editor header */}
      <div className="flex items-center justify-between border-b border-slate-700/50 bg-[#161b22] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-rose-500/80" />
            <span className="h-3 w-3 rounded-full bg-amber-500/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
          </span>
          <span className="font-mono text-xs text-slate-300">sketch.ino</span>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              running
            </span>
          )}
          {isError && (
            <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-mono text-rose-300">
              error
            </span>
          )}
          <span className="font-mono text-[10px] text-slate-500">
            Ctrl+Enter to run
          </span>
        </div>
      </div>

      {/* Editor body — container holds line numbers + content (pre + textarea) */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Line numbers gutter — fixed width 48px, scroll-synced with textarea */}
        <div
          ref={lineRef}
          className="select-none overflow-hidden border-r border-slate-700/50 bg-[#0d1117] text-right text-slate-600"
          style={{
            width: '48px',
            minWidth: '48px',
            padding: '12px 8px 12px 0',
            fontFamily: sharedStyle.fontFamily,
            fontSize: sharedStyle.fontSize,
            lineHeight: sharedStyle.lineHeight,
            letterSpacing: sharedStyle.letterSpacing,
          }}
          aria-hidden
        >
          <pre style={{ margin: 0, whiteSpace: 'pre' }}>{lineNumbers}</pre>
        </div>

        {/* Content wrapper — holds pre (highlight layer) + textarea (input) */}
        <div className="relative flex-1 overflow-hidden">
          {/* Highlight layer (pre) — sits BEHIND the transparent textarea */}
          <pre
            ref={preRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 m-0 overflow-auto text-slate-200"
            style={{
              ...sharedStyle,
              color: '#e2e8f0',
              background: 'transparent',
              overflow: 'auto',
            }}
            dangerouslySetInnerHTML={{ __html: highlighted }}
          />

          {/* Textarea overlay — transparent text, visible caret, sits ON TOP of pre */}
          <textarea
            ref={textareaRef}
            value={localCode}
            onChange={handleChange}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="absolute inset-0 resize-none outline-none"
            style={{
              ...sharedStyle,
              color: 'transparent',
              caretColor: '#e2e8f0',
              background: 'transparent',
              overflow: 'auto',
              resize: 'none',
            }}
            placeholder="// Tulis sketch Arduino di sini..."
          />
        </div>
      </div>
    </div>
  );
}
