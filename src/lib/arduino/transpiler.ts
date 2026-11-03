// Arduino C++ → async JavaScript transpiler (regex-based)
// Handles a common subset of Arduino sketches.

export interface TranspileResult {
  code: string;
  diagnostics: string[];
  setupFound: boolean;
  loopFound: boolean;
}

const ARDUINO_TYPES = [
  'unsigned\\s+long',
  'unsigned\\s+int',
  'unsigned\\s+char',
  'unsigned',
  'signed\\s+char',
  'signed\\s+int',
  'signed\\s+long',
  'signed',
  'long\\s+long',
  'long\\s+double',
  'long',
  'short',
  'int',
  'float',
  'double',
  'bool',
  'boolean',
  'char',
  'byte',
  'word',
  'size_t',
  'uint8_t',
  'uint16_t',
  'uint32_t',
  'uint64_t',
  'int8_t',
  'int16_t',
  'int32_t',
  'int64_t',
  'String',
  'void',
  'auto',
  'DateTime',          // RTClib
  'TimeSpan',          // RTClib
  'MFRC522',           // RFID library (in case used as local type)
  'const\\s+char',
  'static\\s+const\\s+char',
  'static\\s+const',
  'static',
  'const',
  'volatile',
];

// Build the type regex piece
const TYPE_GROUP = ARDUINO_TYPES.join('|');

// Arduino API method/function names that should be routed through the simulator
const SIM_FN_NAMES = [
  'pinMode',
  'digitalWrite',
  'digitalRead',
  'analogWrite',
  'analogRead',
  'analogReadResolution',
  'analogWriteResolution',
  'delay',
  'delayMicroseconds',
  'delayNS',
  'millis',
  'micros',
  'pulseIn',
  'pulseInLong',
  'tone',
  'noTone',
  'map',
  'constrain',
  'random',
  'randomSeed',
  'yield',
  'noInterrupts',
  'interrupts',
  'attachInterrupt',
  'detachInterrupt',
  'digitalPinToInterrupt',
  'shiftIn',
  'shiftOut',
  'bitRead',
  'bitSet',
  'bitClear',
  'bitWrite',
  'bit',
  'lowByte',
  'highByte',
  'wiringPiISR',
];

// Math functions to map to Math.xxx
const MATH_FNS = ['min', 'max', 'abs', 'pow', 'sqrt', 'sin', 'cos', 'tan', 'atan', 'atan2', 'acos', 'asin', 'ceil', 'floor', 'round', 'exp', 'log', 'sq', 'radians', 'degrees'];

function stripComments(src: string): string {
  // Remove /* */ block comments
  let out = src.replace(/\/\*[\s\S]*?\*\//g, '');
  // Remove // line comments (but preserve URLs like http://)
  out = out.replace(/\/\/[^\n\r]*/g, (m) => {
    if (/\/\/\s*https?:\/\//.test(m)) return m;
    return '';
  });
  return out;
}

function processDirectives(src: string, diagnostics: string[]): string {
  let out = src;
  // Drop #include lines (we provide built-in stubs)
  out = out.replace(/^\s*#include[^\n]*$/gm, '');
  // #define NAME value → const NAME = value; (but watch for function-like macros, skip them with warning)
  out = out.replace(/^[ \t]*#[ \t]*define[ \t]+(\w+)\(([^)]*)\)[ \t]+(.+)$/gm, (_m, name, args, body) => {
    diagnostics.push(`Function-like macro '${name}(${args})' tidak didukung; perlu di-inline manual.`);
    return `/* macro ${name}(${args}) ${body} */`;
  });
  out = out.replace(/^[ \t]*#[ \t]*define[ \t]+(\w+)[ \t]+(.+)$/gm, 'const $1 = $2;');
  // Drop other # directives
  out = out.replace(/^[ \t]*#[^\n]*$/gm, '');
  return out;
}

function convertTypeDeclarations(src: string): string {
  let out = src;
  // Function signatures with return types — turn into async function definitions
  // e.g. `unsigned long myFunc(int a, int b)` → `async function myFunc(a, b)`
  const funcSig = new RegExp(
    `(?:const\\s+)?(?:${TYPE_GROUP})(?:\\s+\\*)?\\s+(\\w+)\\s*\\(([^)]*)\\)`,
    'gm'
  );
  out = out.replace(funcSig, (_m, name, argsRaw) => {
    const args = argsRaw
      .split(',')
      .map((a: string) => a.trim())
      .filter(Boolean)
      .map((a: string) => {
        // strip type, keep name; handle pointers and defaults
        const cleaned = a
          .replace(new RegExp(`^(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})(?:\\s*\\*)?\\s*`), '')
          .replace(/=\s*[^,]+$/, '')
          .trim();
        return cleaned;
      })
      .join(', ');
    return `async function ${name}(${args})`;
  });

  // Pass A: array declaration with initializer (drop size if present, convert braces to brackets)
  //   `int arr[] = {1, 2, 3};` → `let arr = [1, 2, 3];`
  //   `int arr[N] = {1, 2, 3};` → `let arr = [1, 2, 3];`
  //   `char keys[ROWS][COLS] = {{...}, {...}};` → `let keys = [[...], [...]];` (multi-dimensional)
  // Supports arbitrary nesting via brace stack scan.
  out = convertArrayInitializers(out, TYPE_GROUP);

  // Pass B: array declaration without initializer, with size
  //   `int arr[N];` → `let arr = new Array(N).fill(0);`
  const arrSizeDecl = new RegExp(
    `(?:^|\\n|\\{)([ \\t]*)(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})\\s+(\\w+)\\s*\\[([^\\]]+)\\]\\s*;`,
    'gm'
  );
  out = out.replace(arrSizeDecl, '$1let $2 = new Array($3).fill(0);');

  // Pass C: array declaration without initializer, empty brackets
  //   `int arr[];` → `let arr = [];`
  const arrEmptyDecl = new RegExp(
    `(?:^|\\n|\\{)([ \\t]*)(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})\\s+(\\w+)\\s*\\[\\]\\s*;`,
    'gm'
  );
  out = out.replace(arrEmptyDecl, '$1let $2 = [];');

  // Pass D: generic scalar declarations
  //   `int x = 5;` → `let x = 5;`
  //   `int x;` → `let x;`
  //   `int a, b, c;` → `let a, b, c;`
  const varDecl = new RegExp(
    `(?::?)(?:^|\\n|\\{)([ \\t]*)(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})(\\s+\\*?\\s*)([A-Za-z_]\\w*(?:\\s*,\\s*[A-Za-z_]\\w*)*)\\s*(?=\\s*[=;])`,
    'g'
  );
  out = out.replace(varDecl, (_m, indent: string, _space, names: string) => {
    const nm = names.replace(/\s+/g, '');
    return `${indent}let ${nm} `;
  });

  // Handle for-loop init: `for (int i = 0; ...)` → `for (let i = 0; ...)`
  // Use `new RegExp` so TYPE_GROUP is interpolated.
  const forInit = new RegExp(
    `\\bfor\\s*\\(\\s*(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})\\s+(\\w+)`,
    'g'
  );
  out = out.replace(forInit, 'for (let $1');

  // Convert array initializer braces to JS array brackets:
  //   `let x = {1, 2, 3};` → `let x = [1, 2, 3];`
  //   `let x[] = {1, 2, 3};` → `let x = [1, 2, 3];`
  // (the optional `[]` between name and `=` comes from the int arr[] form)
  out = out.replace(/let\s+(\w+)\s*(?:\[\])?\s*=\s*\{([^{}]*)\};/g, 'let $1 = [$2];');

  // Fix `let x= expr` (no space) → `let x = expr`
  out = out.replace(/let\s+(\w+)=/g, 'let $1 =');

  // Now handle declarations like `int arr[] = {1,2,3};` → `let arr = [1,2,3];`
  // The previous pass already converted the type → let, so we just need to fix `new Array().fill(0) = ...` case
  out = out.replace(/let\s+(\w+)\s*=\s*new\s+Array\(([^)]*)\)\.fill\(0\)\s*=\s*/g, 'let $1 = ');
  // Plain `int x;` that wasn't caught (because no = and no array): make sure we replace stray `let x = new Array().fill(0);` etc.
  // (no-op)

  // Pointer star removal like `int * p` → `let p` (best-effort)
  out = out.replace(/let\s+\*/g, 'let ');

  // Casts: `(type)expr` — for most uses, just strip the cast since JS numbers
  // are 64-bit floats and can hold the value ranges Arduino sketches use.
  // For numeric narrowing, we use `(...)` wrapping via the existing parentheses.
  const castTypes = [
    'int', 'byte', 'char', 'long', 'short', 'float', 'double', 'bool',
    'unsigned\\s+long', 'unsigned\\s+int', 'unsigned\\s+char', 'unsigned',
    'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t',
    'int8_t', 'int16_t', 'int32_t', 'int64_t',
    'size_t', 'word',
  ];
  for (const t of castTypes) {
    const re = new RegExp(`\\(\\s*${t}\\s*\\)`, 'g');
    out = out.replace(re, '');
  }
  // Note: We removed the cast but left the surrounding parens, e.g. `(uint16_t)(expr)` → `(expr)` which is valid JS.

  // Reference notation `int &y = x;` → `let y = x;`
  out = out.replace(/let\s+&\s*/g, 'let ');

  // const correctness for primitive types — turn `const int X = 5` into `const X = 5` if any slipped through
  out = out.replace(/\bconst\s+(?:int|byte|char|long|unsigned|float|double|bool|boolean|short|size_t|uint\d+_t|int\d+_t)\s+/g, 'const ');

  return out;
}

function convertClassInstances(src: string): string {
  // Convert C++ class library instances to JS `const <name> = __sim.createX(...)`.
  // IMPORTANT: this must run BEFORE convertTypeDeclarations, because funcSig
  // would otherwise convert `ClassName instance(args)` into `async function instance(args)`.
  let out = src;
  // Servo: `Servo myServo;` → `const myServo = __sim.createServo();`
  out = out.replace(/\bServo\s+(\w+)\s*(?:=\s*[^;]+)?;/g, 'const $1 = __sim.createServo();');
  // LiquidCrystal (parallel): `LiquidCrystal lcd(rs, e, d4, d5, d6, d7);` → `const lcd = __sim.createLCD(...);`
  out = out.replace(/\bLiquidCrystal\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createLCD($2);');
  // SoftwareSerial
  out = out.replace(/\bSoftwareSerial\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createSerialPort($2);');
  // Keypad
  out = out.replace(/\bKeypad\s+(\w+)\s*=\s*Keypad\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createKeypad($2);');
  out = out.replace(/\bKeypad\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createKeypad($2);');
  // makeKeymap unwrap
  out = out.replace(/\bmakeKeymap\s*\(([^()]*)\)/g, '$1');
  // Stepper
  out = out.replace(/\bStepper\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createStepper($2);');
  // Adafruit_NeoPixel
  out = out.replace(/\bAdafruit_NeoPixel\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createNeoPixel($2);');
  // DHT
  out = out.replace(/\bDHT\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createDHT($2);');
  // LiquidCrystal_I2C
  out = out.replace(/\bLiquidCrystal_I2C\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createLCDI2C($2);');
  // MFRC522
  out = out.replace(/\bMFRC522\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createRFID($2);');
  // RTC_DS3231 / RTC_DS1307 (declaration without args)
  out = out.replace(/\bRTC_DS3231\s+(\w+)\s*(?:=\s*[^;]+)?;/g, 'const $1 = __sim.createRTC();');
  out = out.replace(/\bRTC_DS1307\s+(\w+)\s*(?:=\s*[^;]+)?;/g, 'const $1 = __sim.createRTC();');
  // Adafruit_SSD1306 (OLED display, I2C)
  // `Adafruit_SSD1306 display(width, height, &Wire, reset);` → `const display = __sim.createOLED(width, height, null, reset);`
  // Note: `&Wire` is handled separately below (strip C++ address-of operator).
  out = out.replace(/\bAdafruit_SSD1306\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createOLED($2);');
  return out;
}

function replaceArduinoApi(src: string): string {
  let out = src;
  // Strip C++ address-of operator (`&Wire`, `&lcd`) — JS doesn't have pointers
  // Must run BEFORE Wire replacement so `&Wire` becomes `Wire` then `__sim.wire`.
  out = out.replace(/&([a-zA-Z_]\w*)/g, '$1');
  // `Wire` (I2C) — provide a no-op stub object
  out = out.replace(/\bWire\b/g, '__sim.wire');
  // `SPI` (for MFRC522) — provide a no-op stub object
  out = out.replace(/\bSPI\b/g, '__sim.spi');

  // Arduino constants — replace identifiers (but skip property access like obj.HIGH)
  const consts: Record<string, string> = {
    HIGH: '1',
    LOW: '0',
    OUTPUT: '1',
    INPUT: '0',
    INPUT_PULLUP: '2',
    LED_BUILTIN: '13',
    A0: '14',
    A1: '15',
    A2: '16',
    A3: '17',
    A4: '18',
    A5: '19',
    PI: 'Math.PI',
    HALF_PI: '(Math.PI/2)',
    TWO_PI: '(Math.PI*2)',
    DEG_TO_RAD: '(Math.PI/180)',
    RAD_TO_DEG: '(180/Math.PI)',
    SERIAL: '0',
    LSBFIRST: '0',
    MSBFIRST: '1',
    INTERNAL: '1',
    DEFAULT: '0',
    EXTERNAL: '2',
    BIN: '2',
    DEC: '10',
    OCT: '8',
    HEX: '16',
    CHANGE: '4',
    FALLING: '3',
    RISING: '2',
    CEILING: '0',
    FLOOR: '1',
    ROUND: '2',
    WHOLE: '3',
    F_CPU: '16000000',
    true: 'true',
    false: 'false',
    NULL: 'null',
    NAN: 'NaN',
    INFINITY: 'Infinity',
    // DHT sensor types
    DHT11: '"dht11"',
    DHT22: '"dht22"',
    DHT21: '"dht21"',
    AM2301: '"dht21"',
    // NeoPixel constants — we just normalize to a numeric type code (not actually used by the proxy)
    NEO_RGB: '0',
    NEO_GRB: '1',
    NEO_RGBW: '2',
    NEO_GRBW: '3',
    NEO_KHZ400: '400',
    NEO_KHZ800: '800',
    // MFRC522 constants — return numeric enum values (not actually used by proxy)
    MFRC522_NO_CARD: '-1',
    MI_DEFAULT: '0',
    // Stepper constants
    FORWARD: '1',
    BACKWARD: '-1',
    // Adafruit_SSD1306 / Adafruit_GFX constants
    SSD1306_SWITCHCAPVCC: '1',
    SSD1306_I2C_ADDRESS: '0x3C',
    WHITE: '1',
    BLACK: '0',
    // Adafruit_GFX constants
    GxEPD_BLACK: '0',
    GxEPD_WHITE: '1',
    GxEPD_INVERSE: '2',
    // Adafruit_GFX font constants (used by some sketches)
    'SSD1306_BLACK': '0',
    'SSD1306_WHITE': '1',
    'SSD1306_INVERSE': '2',
  };
  for (const [name, val] of Object.entries(consts)) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${name}(?![A-Za-z0-9_])`, 'g');
    out = out.replace(re, val);
  }

  // Serial.x → __sim.serialXxx() with arg rewriting
  out = out.replace(/\bSerial\.begin\s*\(/g, '__sim.serialBegin(');
  out = out.replace(/\bSerial\.end\s*\(/g, '__sim.serialEnd(');
  out = out.replace(/\bSerial\.available\s*\(/g, '__sim.serialAvailable(');
  out = out.replace(/\bSerial\.availableForWrite\s*\(/g, '__sim.serialAvailable(');
  out = out.replace(/\bSerial\.read\s*\(/g, '__sim.serialRead(');
  out = out.replace(/\bSerial\.readBytes\s*\(/g, '__sim.serialReadBytes(');
  out = out.replace(/\bSerial\.readBytesUntil\s*\(/g, '__sim.serialReadBytesUntil(');
  out = out.replace(/\bSerial\.readString\s*\(\s*\)/g, '__sim.serialReadString()');
  out = out.replace(/\bSerial\.readStringUntil\s*\(/g, '__sim.serialReadStringUntil(');
  out = out.replace(/\bSerial\.parseInt\s*\(/g, '__sim.serialParseInt(');
  out = out.replace(/\bSerial\.parseFloat\s*\(/g, '__sim.serialParseFloat(');
  out = out.replace(/\bSerial\.find\s*\(/g, '__sim.serialFind(');
  out = out.replace(/\bSerial\.peek\s*\(/g, '__sim.serialPeek(');
  out = out.replace(/\bSerial\.flush\s*\(/g, '__sim.serialFlush(');
  out = out.replace(/\bSerial\.write\s*\(/g, '__sim.serialWrite(');
  out = out.replace(/\bSerial\.print\s*\(/g, '__sim.serialPrint(');
  out = out.replace(/\bSerial\.println\s*\(/g, '__sim.serialPrintln(');
  out = out.replace(/\bSerial\.setTimeout\s*\(/g, '__sim.serialSetTimeout(');

  // Math-style Arduino helpers
  for (const fn of MATH_FNS) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    switch (fn) {
      case 'min':
      case 'max':
      case 'abs':
      case 'pow':
      case 'sqrt':
      case 'sin':
      case 'cos':
      case 'tan':
      case 'atan':
      case 'atan2':
      case 'acos':
      case 'asin':
      case 'ceil':
      case 'floor':
      case 'round':
      case 'exp':
      case 'log':
        out = out.replace(re, `Math.${fn}(`);
        break;
      case 'sq':
        out = out.replace(re, '__sim.sq(');
        break;
      case 'radians':
        out = out.replace(re, '__sim.radians(');
        break;
      case 'degrees':
        out = out.replace(re, '__sim.degrees(');
        break;
    }
  }
  // isNaN/isinf/isfinite — Arduino macros map to JS globals
  out = out.replace(/(?<![A-Za-z0-9_.])isnan\s*\(/g, 'isNaN(');
  out = out.replace(/(?<![A-Za-z0-9_.])isinf\s*\(/g, '!isFinite(');
  out = out.replace(/(?<![A-Za-z0-9_.])isfinite\s*\(/g, 'isFinite(');
  out = out.replace(/(?<![A-Za-z0-9_.])isnormal\s*\(/g, 'isFinite(');

  // Other Arduino API functions — route to __sim
  for (const fn of SIM_FN_NAMES) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    // Some functions need to be awaitable
    if (fn === 'delay' || fn === 'delayMicroseconds' || fn === 'delayNS') {
      out = out.replace(re, `await __sim.${fn}(`);
    } else if (fn === 'yield') {
      out = out.replace(re, 'await __sim.yield(');
    } else {
      out = out.replace(re, `__sim.${fn}(`);
    }
  }

  // `String(x)` calls — keep as-is (JS String works similarly enough)
  // `String(x, base)` — Arduino treats 2nd arg as base; we just String(x)
  out = out.replace(/\bString\(([^,()]+),\s*(?:2|8|10|16|BIN|OCT|DEC|HEX)\)/g, 'String($1)');

  // char(x) — Arduino: convert int to char (single ASCII); JS String.fromCharCode
  out = out.replace(/\bchar\s*\(/g, 'String.fromCharCode(');

  // byte(x) — Arduino: cast to byte; JS: x & 0xFF
  out = out.replace(/\bbyte\s*\(/g, '((x) => (x & 0xFF))(');

  // `for(;;)` works in JS too. Loops with int i=0 etc. — handled by type strip pass.

  return out;
}

function fixLiterals(src: string): string {
  // Arduino suffixes: 123L, 123UL, 123u, 0xFF, 0b1010
  let out = src;
  // 0b binary → parseInt
  out = out.replace(/\b0b([01]+)\b/g, 'parseInt("$1",2)');
  // 0x hex stays valid in JS
  // Suffix L, UL, u on decimal numbers
  out = out.replace(/\b(\d+)[uUlL]+\b/g, '$1');
  return out;
}

// Helper to convert array initializers with brace syntax to JS array brackets.
// Handles arbitrary nesting via brace-stack scanning.
// Also converts the C++ type prefix to `let`.
function convertArrayInitializers(src: string, typeGroup: string): string {
  const startRe = new RegExp(
    `(^|\\n|\\{)([ \\t]*)(?:const\\s+)?(?:volatile\\s+)?(?:${typeGroup})\\s+(\\w+)((?:\\s*\\[[^\\]]*\\])*)\\s*=\\s*\\{`,
    'gm'
  );

  let result = '';
  let lastEnd = 0;
  let match: RegExpExecArray | null;
  while ((match = startRe.exec(src)) !== null) {
    const leadingChar = match[1];
    const indent = match[2];
    const name = match[3];
    const matchStart = match.index;
    const matchEnd = matchStart + match[0].length;
    // Opening `{` is at matchEnd - 1
    const openBraceIdx = matchEnd - 1;

    // Find matching `}` by walking with a brace stack
    let depth = 0;
    let i = openBraceIdx;
    while (i < src.length) {
      const c = src[i];
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        if (depth === 0) break;
      }
      i++;
    }

    if (i >= src.length) {
      // No matching brace found; skip this match
      // (advance regex by 1 to avoid infinite loop)
      startRe.lastIndex = matchEnd;
      continue;
    }

    // Append everything before this match (preserved verbatim)
    result += src.slice(lastEnd, matchStart);

    // Compute converted initializer (replace `{` → `[`, `}` → `]` inside this range)
    const content = src.slice(openBraceIdx, i + 1);
    const converted = content.replace(/\{/g, '[').replace(/\}/g, ']');

    // Build replacement: keep leading char + `let name = converted-initializer`
    result += `${leadingChar}${indent}let ${name} = ${converted}`;

    // Advance lastEnd past the closing `}`
    lastEnd = i + 1;

    // Reset regex lastIndex to skip past the converted range
    startRe.lastIndex = i + 1;
  }

  // Append remaining source
  result += src.slice(lastEnd);
  return result;
}

// Helper to handle `static <type> <name>...;` declarations.
// In C++, `static` inside a function makes the variable persist across calls.
// JS doesn't have an equivalent. We strip `static` so the declaration compiles,
// accepting that the variable will be re-initialized each call.
// For most sketches this is acceptable; for animations that depend on persistent state,
// the user can use file-scope (global) variables instead.
function stripStatic(src: string, typeGroup: string): string {
  // Match `static <type> <name>...` (variable declarations only).
  // Use word boundary to avoid matching `static` as part of an identifier.
  // The lookahead ensures we only match when followed by a valid type + identifier.
  const re = new RegExp(
    `\\bstatic\\s+(?=(?:const\\s+|volatile\\s+)*(?:${typeGroup})\\s+\\w)`,
    'g'
  );
  return src.replace(re, '');
}

export function transpile(arduinoCode: string): TranspileResult {
  const diagnostics: string[] = [];
  let src = arduinoCode;
  src = stripComments(src);
  src = processDirectives(src, diagnostics);
  src = stripStatic(src, TYPE_GROUP);
  src = convertClassInstances(src);
  src = convertTypeDeclarations(src);
  src = fixLiterals(src);
  src = replaceArduinoApi(src);

  // Wrap setup() and loop() as async functions — they may already have been caught by the func-sig pass.
  // Use negative lookbehind to avoid double-prefixing `async async function setup(`.
  src = src.replace(/(?<!async\s)\bfunction\s+setup\s*\(/, 'async function setup(');
  src = src.replace(/(?<!async\s)\bfunction\s+loop\s*\(/, 'async function loop(');
  // Fallback: in case funcSig didn't catch `void setup()` (e.g. malformed input), still wrap.
  src = src.replace(/(?<!function\s)\bvoid\s+setup\s*\(/, 'async function setup(');
  src = src.replace(/(?<!function\s)\bvoid\s+loop\s*\(/, 'async function loop(');

  const setupFound = /\basync function setup\b/.test(src) || /\bfunction setup\b/.test(src);
  const loopFound = /\basync function loop\b/.test(src) || /\bfunction loop\b/.test(src);

  return { code: src, diagnostics, setupFound, loopFound };
}
