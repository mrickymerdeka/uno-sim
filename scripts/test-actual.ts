// Test using actual transpiler module
import { transpile } from '../src/lib/arduino/transpiler.ts';

const code = `// Serial Echo
void setup() {
  Serial.begin(9600);
  Serial.println("Serial Echo siap. Ketik sesuatu...");
}

void loop() {
  if (Serial.available() > 0) {
    String s = Serial.readStringUntil('\\\\n');
    Serial.print("Anda mengetik: ");
    Serial.println(s);
  }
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
