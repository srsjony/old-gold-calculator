/**
 * Issue Shop-tier licence keys.
 *
 *   node scripts/make-keys.mjs            -> 10 random keys
 *   node scripts/make-keys.mjs SHOP       -> the key for the body "SHOP"
 *   node scripts/make-keys.mjs --check OGC-SHOP-XTQY
 *
 * Give one key per paying shop. A key works on any device; it is a
 * client-side gate, not a security boundary.
 */
import { makeKey, isValidKey } from '../src/license.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBody() {
  let s = '';
  for (let i = 0; i < 4; i += 1) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

const args = process.argv.slice(2);

if (args[0] === '--check') {
  const key = args[1];
  console.log(`${key} -> ${isValidKey(key) ? 'VALID' : 'INVALID'}`);
} else if (args[0]) {
  console.log(makeKey(args[0]));
} else {
  const seen = new Set();
  while (seen.size < 10) seen.add(randomBody());
  for (const body of seen) console.log(makeKey(body));
}
