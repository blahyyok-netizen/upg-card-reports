import test from 'node:test';
import assert from 'node:assert/strict';
import packageJson from '../package.json';

test('tooling scripts and patched Next.js version are present', () => {
  assert.equal(packageJson.scripts.test, 'tsx --test tests/*.test.ts');
  assert.equal(packageJson.scripts.typecheck, 'tsc --noEmit --incremental false');
  const [major, minor, patch] = packageJson.dependencies.next.replace(/^\^/, '').split('.').map(Number);
  assert.ok(major > 14 || (major === 14 && minor === 2 && patch >= 25));
});
