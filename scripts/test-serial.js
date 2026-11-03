// Test serial echo transpile + run

const code = `// Serial Echo — baca dari Serial dan kirim balik.

void setup() {
  Serial.begin(9600);
  Serial.println("Serial Echo siap. Ketik sesuatu...");
}

void loop() {
  if (Serial.available() > 0) {
    String s = Serial.readStringUntil('\\n');
    Serial.print("Anda mengetik: ");
    Serial.println(s);
  }
}
`;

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
  return out;
}

function fixLiterals(src) { return src; }

function replaceArduinoApi(src) {
  let out = src;
  out = out.replace(/\bWire\b/g, '__sim.wire');

  const consts = { HIGH: '1', LOW: '0', OUTPUT: '1', INPUT: '0', INPUT_PULLUP: '2',
    LED_BUILTIN: '13', A0: '14', A1: '15', A2: '16', A3: '17', A4: '18', A5: '19',
    true: 'true', false: 'false', NULL: 'null', NAN: 'NaN', INFINITY: 'Infinity',
    BIN: '2', DEC: '10', OCT: '8', HEX: '16', PI: 'Math.PI' };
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

  const mathFns = ['min', 'max', 'abs'];
  for (const fn of mathFns) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    out = out.replace(re, `Math.${fn}(`);
  }

  const simFns = ['pinMode', 'digitalWrite', 'digitalRead', 'analogWrite', 'analogRead', 'delay', 'delayMicroseconds', 'millis', 'micros', 'map', 'constrain', 'random'];
  for (const fn of simFns) {
    const re = new RegExp(`(?<![A-Za-z0-9_.])${fn}\\(`, 'g');
    if (fn === 'delay' || fn === 'delayMicroseconds') {
      out = out.replace(re, `await __sim.${fn}(`);
    } else {
      out = out.replace(re, `__sim.${fn}(`);
    }
  }

  return out;
}

let src = code;
src = stripComments(src);
src = processDirectives(src, []);
src = convertTypeDeclarations(src);
src = fixLiterals(src);
src = replaceArduinoApi(src);
src = src.replace(/(?<!async\s)\bfunction\s+setup\s*\(/, 'async function setup(');
src = src.replace(/(?<!async\s)\bfunction\s+loop\s*\(/, 'async function loop(');
console.log('=== FINAL ===');
console.log(src);

// Mock simulator
const sim = {
  serialInputPending: 'Halo Arduino!',
  serialOutput: [],
  serialBegin(b) { this.baud = b; },
  serialAvailable() { return this.serialInputPending.length; },
  serialReadStringUntil(term) {
    const idx = this.serialInputPending.indexOf(term);
    if (idx === -1) {
      const s = this.serialInputPending;
      this.serialInputPending = '';
      return s;
    }
    const s = this.serialInputPending.slice(0, idx);
    this.serialInputPending = this.serialInputPending.slice(idx + term.length);
    return s;
  },
  serialPrint(v) { this.serialOutput.push({text: String(v), newline: false}); },
  serialPrintln(v) { this.serialOutput.push({text: v !== undefined ? String(v) : '', newline: true}); },
  async delay(ms) { /* noop */ },
};

try {
  const factory = new Function('__sim', '"use strict";\n' + src + '\nreturn { setup, loop };');
  const { setup, loop } = factory(sim);
  (async () => {
    await setup();
    await loop();
    console.log('\n=== SERIAL OUTPUT ===');
    let out = '';
    for (const l of sim.serialOutput) {
      out += l.text;
      if (l.newline) out += '\n';
    }
    console.log(JSON.stringify(out));
    console.log(out);
  })();
} catch (e) {
  console.log('\n✗ Error:', e.message);
  console.log(e.stack);
}
