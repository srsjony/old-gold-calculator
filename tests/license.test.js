import test from 'node:test';
import assert from 'node:assert/strict';
import { checksum, makeKey, isValidKey } from '../src/license.js';

test('checksum is deterministic', () => {
  assert.equal(checksum('ABCD'), checksum('ABCD'));
  assert.equal(checksum('abcd'), checksum('ABCD'));
  assert.equal(checksum('ABCD').length, 4);
});

test('makeKey produces a valid key', () => {
  const k = makeKey('ABCD');
  assert.match(k, /^OGC-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(isValidKey(k), true);
});

test('a tampered key is rejected', () => {
  const k = makeKey('ABCD');
  const bad = k.slice(0, -1) + (k.endsWith('A') ? 'B' : 'A');
  assert.equal(isValidKey(bad), false);
  assert.equal(isValidKey('OGC-ABCD-XXXX'), false);
});

test('malformed keys are rejected', () => {
  assert.equal(isValidKey(''), false);
  assert.equal(isValidKey('nonsense'), false);
  assert.equal(isValidKey('OGC-AB-1234'), false);
  assert.equal(isValidKey(null), false);
});

test('lowercase and whitespace are tolerated', () => {
  const k = makeKey('WXYZ');
  assert.equal(isValidKey('  ' + k.toLowerCase() + ' '), true);
});
