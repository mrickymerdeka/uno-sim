// Debug transpiler output

const code = `// Blink — menyalakan LED built-in (pin 13) setiap 1 detik.
// Contoh klasik Arduino "Hello World".

#define LED 13

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(1000);
  digitalWrite(LED, LOW);
  delay(1000);
}
`;

// Inline a copy of transpile logic for testing
const ARDUINO_TYPES = [
  'unsigned\\s+long', 'unsigned\\s+int', 'unsigned\\s+char', 'unsigned',
  'signed\\s+char', 'signed\\s+int', 'signed\\s+long', 'signed',
  'long\\s+long', 'long\\s+double', 'long', 'short', 'int', 'float', 'double',
  'bool', 'boolean', 'char', 'byte', 'word', 'size_t',
  'uint8_t', 'uint16_t', 'uint32_t', 'int8_t', 'int16_t', 'int32_t',
  'String', 'void', 'auto',
  'const\\s+char', 'static\\s+const\\s+char', 'static\\s+const', 'static',
  'const', 'volatile',
];
const TYPE_GROUP = ARDUINO_TYPES.join('|');

function stripComments(src) {
  let out = src.replace(/\/\*[\s\S]*?\*\//g, '');
  out = out.replace(/\/\/[^\n\r]*/g, (m) => {
    if (/\/\/\s*https?:\/\//.test(m)) return m;
    return '';
  });
  return out;
}

function processDirectives(src, diagnostics) {
  let out = src;
  out = out.replace(/^\s*#include[^\n]*$/gm, '');
  out = out.replace(/^[ \t]*#[ \t]*define[ \t]+(\w+)\(([^)]*)\)[ \t]+(.+)$/gm, (_m, name, args, body) => {
    diagnostics.push(`macro ${name}(${args})`);
    return `/* macro ${name}(${args}) ${body} */`;
  });
  out = out.replace(/^[ \t]*#[ \t]*define[ \t]+(\w+)[ \t]+(.+)$/gm, 'const $1 = $2;');
  out = out.replace(/^[ \t]*#[^\n]*$/gm, '');
  return out;
}

function convertTypeDeclarations(src) {
  let out = src;
  const funcSig = new RegExp(
    `(?:const\\s+)?(?:${TYPE_GROUP})(?:\\s+\\*)?\\s+(\\w+)\\s*\\(([^)]*)\\)`,
    'gm'
  );
  out = out.replace(funcSig, (_m, name, argsRaw) => {
    const args = argsRaw.split(',').map(a => a.trim()).filter(Boolean).map(a => {
      const cleaned = a.replace(new RegExp(`^(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})(?:\\s*\\*)?\\s*`), '').replace(/=\s*[^,]+$/, '').trim();
      return cleaned;
    }).join(', ');
    return `async function ${name}(${args})`;
  });

  const varDecl = new RegExp(
    `(?:::)(?:^|\\n|\\{)([ \\t]*)(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})(\\s+\\*?\\s*)([A-Za-z_]\\w*(?:\\s*,\\s*[A-Za-z_]\\w*)*)\\s*(?:\\[([^\\]]+)\\])?(?=\\s*[=;])`,
    'g'
  );
  out = out.replace(varDecl, (m, indent, _space, names, arrSize) => {
    const nm = names.replace(/\s+/g, '');
    if (arrSize) {
      if (m.includes('=')) {
        return m.replace(new RegExp(`(?:const\\s+)?(?:volatile\\s+)?(?:${TYPE_GROUP})`), 'let');
      }
      return `${indent}let ${nm} = new Array(${arrSize}).fill(0);`;
    }
    return `${indent}let ${nm}`;
  });
  out = out.replace(/let\s+(\w+)\s*=\s*new\s+Array\(([^)]+)\)\.fill\(0\)\s*=\s*/g, 'let $1 = ');
  out = out.replace(/let\s+\*/g, 'let ');
  out = out.replace(/\(\s*int\s*\)/g, '|0 ');
  out = out.replace(/\(\s*byte\s*\)/g, '|0 ');
  out = out.replace(/\(\s*char\s*\)/g, '|0 ');
  out = out.replace(/\(\s*long\s*\)/g, '|0 ');
  out = out.replace(/\(\s*float\s*\)/g, 'Number(').replace(/\(\s*double\s*\)/g, 'Number(');
  out = out.replace(/let\s+&\s*/g, 'let ');
  out = out.replace(/\bconst\s+(?:int|byte|char|long|unsigned|float|double|bool|boolean|short|size_t|uint\d+_t|int\d+_t)\s+/g, 'const ');
  return out;
}

function fixLiterals(src) {
  let out = src;
  out = out.replace(/\b0b([01]+)\b/g, 'parseInt("$1",2)');
  out = out.replace(/\b(\d+)[uUlL]+\b/g, '$1');
  return out;
}

function replaceArduinoApi(src) {
  let out = src;
  out = out.replace(/\bServo\s+(\w+)\s*(?:=\s*[^;]+)?;/g, 'const $1 = __sim.createServo();');
  out = out.replace(/\bLiquidCrystal\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createLCD($2);');
  out = out.replace(/\bSoftwareSerial\s+(\w+)\s*\(([^;]*)\)\s*;/g, 'const $1 = __sim.createSerialPort($2);');
  out = out.replace(/\bWire\b/g, '__sim.wire');

  const consts = { HIGH: '1', LOW: '0', OUTPUT: '1', INPUT: '0', INPUT_PULLUP: '2',
    LED_BUILTIN: '13', A0: '14', A1: '15', A2: '16', A3: '17', A4: '18', A5: '19',
    PI: 'Math.PI', HALF_PI: '(Math.PI/2)', TWO_PI: '(Math.PI*2)',
    DEG_TO_RAD: '(Math.PI/180)', RAD_TO_DEG: '(180/Math.PI)',
    SERIAL: '0', LSBFIRST: '0', MSBFIRST: '1', INTERNAL: '1', DEFAULT: '0', EXTERNAL: '2',
    BIN: '2', DEC: '10', OCT: '8', HEX: '16',
    CHANGE: '4', FALLING: '3', RISING: '2',
    CEILING: '0', FLOOR: '1', ROUND: '2', WHOLE: '3', F_CPU: '16000000',
    true: 'true', false: 'false', NULL: 'null', NAN: 'NaN', INFINITY: 'Infinity',
  };
  for (const [name, val] of Object.entries(consts)) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${name}(?![A-Za-z0-9_])`, 'g');
    out = out.replace(re, val);
  }

  out = out.replace(/\bSerial\.begin\s*\(/g, '__sim.serialBegin(');
  out = out.replace(/\bSerial\.available\s*\(/g, '__sim.serialAvailable(');
  out = out.replace(/\bSerial\.read\s*\(/g, '__sim.serialRead(');
  out = out.replace(/\bSerial\.readString\s*\(\s*\)/g, '__sim.serialReadString()');
  out = out.replace(/\bSerial\.readStringUntil\s*\(/g, '__sim.serialReadStringUntil(');
  out = out.replace(/\bSerial\.parseInt\s*\(/g, '__sim.serialParseInt(');
  out = out.replace(/\bSerial\.print\s*\(/g, '__sim.serialPrint(');
  out = out.replace(/\bSerial\.println\s*\(/g, '__sim.serialPrintln(');
  out = out.replace(/\bSerial\.write\s*\(/g, '__sim.serialWrite(');
  out = out.replace(/\bSerial\.flush\s*\(/g, '__sim.serialFlush(');
  out = out.replace(/\bSerial\.peek\s*\(/g, '__sim.serialPeek(');
  out = out.replace(/\bSerial\.parseFloat\s*\(/g, '__sim.serialParseFloat(');
  out = out.replace(/\bSerial\.availableForWrite\s*\(/g, '__sim.serialAvailable(');

  const mathFns = ['min', 'max', 'abs', 'pow', 'sqrt', 'sin', 'cos', 'tan', 'atan', 'atan2', 'acos', 'asin', 'ceil', 'floor', 'round', 'exp', 'log'];
  for (const fn of mathFns) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    out = out.replace(re, `Math.${fn}(`);
  }
  out = out.replace(/(?<![A-Za-z0-9_.])sq\(/g, '__sim.sq(');
  out = out.replace(/(?<![A-Za-z0-9_.])radians\(/g, '__sim.radians(');
  out = out.replace(/(?<![A-Za-z0-9_.])degrees\(/g, '__sim.degrees(');

  const simFns = ['pinMode', 'digitalWrite', 'digitalRead', 'analogWrite', 'analogRead',
    'analogReadResolution', 'analogWriteResolution', 'delay', 'delayMicroseconds',
    'delayNS', 'millis', 'micros', 'pulseIn', 'pulseInLong', 'tone', 'noTone',
    'map', 'constrain', 'random', 'randomSeed', 'yield', 'noInterrupts', 'interrupts',
    'attachInterrupt', 'detachInterrupt', 'digitalPinToInterrupt', 'shiftIn', 'shiftOut',
    'bitRead', 'bitSet', 'bitClear', 'bitWrite', 'bit', 'lowByte', 'highByte'];
  for (const fn of simFns) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    if (fn === 'delay' || fn === 'delayMicroseconds' || fn === 'delayNS') {
      out = out.replace(re, `await __sim.${fn}(`);
    } else if (fn === 'yield') {
      out = out.replace(re, 'await __sim.yield(');
    } else {
      out = out.replace(re, `__sim.${fn}(`);
    }
  }

  out = out.replace(/\bString\(([^,()]+),\s*(?:2|8|10|16|BIN|OCT|DEC|HEX)\)/g, 'String($1)');
  out = out.replace(/\bchar\s*\(/g, 'String.fromCharCode(');
  out = out.replace(/\bbyte\s*\(/g, '((x) => (x & 0xFF))(');
  return out;
}

let src = code;
src = stripComments(src);
console.log('=== After stripComments ===');
console.log(src);
src = processDirectives(src, []);
console.log('=== After processDirectives ===');
console.log(src);
src = convertTypeDeclarations(src);
console.log('=== After convertTypeDeclarations ===');
console.log(src);
src = fixLiterals(src);
src = replaceArduinoApi(src);
src = src.replace(/\bfunction\s+setup\s*\(/, 'async function setup(');
src = src.replace(/\bfunction\s+loop\s*\(/, 'async function loop(');
console.log('=== FINAL ===');
console.log(src);

// Try to compile
try {
  new Function('__sim', '"use strict";\n' + src + '\nreturn { setup: typeof setup !== "undefined" ? setup : null, loop: typeof loop !== "undefined" ? loop : null };');
  console.log('\n✓ Compile OK');
} catch (e) {
  console.log('\n✗ Compile error:', e.message);
}
