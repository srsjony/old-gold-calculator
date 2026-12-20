/**
 * Privacy-friendly counters via Abacus (free, no account, no cookies, no PII).
 *
 * Counts events only: page views, quotes calculated, voucher prints, pay clicks.
 * Every call is fire-and-forget; a failure never breaks the page.
 */

const BASE = 'https://abacus.jasoncameron.dev';
const NS = 'old-gold-calculator';

/** Increment a counter. Resolves to the new value, or null on failure. */
export async function hit(name) {
  try {
    const r = await fetch(`${BASE}/hit/${NS}/${name}`, { mode: 'cors' });
    if (!r.ok) return null;
    const j = await r.json();
    return typeof j.value === 'number' ? j.value : null;
  } catch {
    return null;
  }
}

/** Read a counter without incrementing. Resolves to the value, or null. */
export async function get(name) {
  try {
    const r = await fetch(`${BASE}/get/${NS}/${name}`, { mode: 'cors' });
    if (!r.ok) return null;
    const j = await r.json();
    return typeof j.value === 'number' ? j.value : null;
  } catch {
    return null;
  }
}
