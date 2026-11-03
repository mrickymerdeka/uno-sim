import { transpile } from '../src/lib/arduino/transpiler.ts';
import { EXAMPLES } from '../src/lib/arduino/examples.ts';

let passCount = 0;
let failCount = 0;

for (const ex of EXAMPLES) {
  const result = transpile(ex.code);
  try {
    new Function('__sim', '"use strict";\n' + result.code + '\nreturn { setup: typeof setup !== "undefined" ? setup : null, loop: typeof loop !== "undefined" ? loop : null };');
    console.log(`✓ ${ex.id}: compile OK`);
    passCount++;
  } catch (e: any) {
    console.log(`✗ ${ex.id}: ${e.message}`);
    console.log('  Transpiled:');
    result.code.split('\n').forEach((line, i) => console.log(`  ${i+1}: ${line}`));
    failCount++;
  }
}

console.log(`\n${passCount} passed, ${failCount} failed`);
