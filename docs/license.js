/**
 * Shop-tier licence keys.
 *
 * A key is OGC-XXXX-CCCC where CCCC is a checksum of XXXX under a fixed salt.
 * This is a client-side gate for a ₹299 product, not a security boundary:
 * it stops casual sharing, nothing more.
 */

const SALT = 'old-gold-calculator-shop-v1';

/** Deterministic 4-char checksum for a 4-char body. */
export function checksum(body) {
  let h = 2166136261;
  const s = SALT + body.toUpperCase();
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  let n = h >>> 0;
  for (let i = 0; i < 4; i += 1) {
    out += alphabet[n % 32];
    n = Math.floor(n / 32) + 7919;
  }
  return out;
}

/** Build a full key from a 4-char body. */
export function makeKey(body) {
  const b = String(body).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (b.length !== 4) throw new RangeError('body must be 4 characters');
  return `OGC-${b}-${checksum(b)}`;
}

/** True when the key is well formed and its checksum matches. */
export function isValidKey(key) {
  const m = /^OGC-([A-Z0-9]{4})-([A-Z0-9]{4})$/.exec(String(key || '').trim().toUpperCase());
  if (!m) return false;
  return checksum(m[1]) === m[2];
}
