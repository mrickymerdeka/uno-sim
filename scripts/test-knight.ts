import { transpile } from '../src/lib/arduino/transpiler.ts';

const code = `// Knight Rider — efek LED menyala berurutan.
int pins[] = {3, 5, 6, 9, 10, 11};
int nPins = 6;
int idx = 0;
int dir = 1;

void setup() {
  for (int i = 0; i < nPins; i++) {
    pinMode(pins[i], OUTPUT);
  }
}

void loop() {
  for (int i = 0; i < nPins; i++) {
    analogWrite(pins[i], i == idx ? 255 : 30);
  }
  idx += dir;
  if (idx <= 0 || idx >= nPins - 1) {
    dir = -dir;
  }
  delay(120);
}
`;

console.log('=== ORIGINAL ===');
console.log(code);

const result = transpile(code);
console.log('=== TRANSPILED ===');
console.log(result.code);

try {
  new Function('__sim', '"use strict";\n' + result.code + '\nreturn { setup: typeof setup !== "undefined" ? setup : null, loop: typeof loop !== "undefined" ? loop : null };');
  console.log('\n✓ Compile OK');
} catch (e) {
  console.log('\n✗ Compile error:', e.message);
}
