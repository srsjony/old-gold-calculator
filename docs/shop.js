/**
 * Shop tier — saved bills, rate memory, licence gate.
 *
 * Everything is local (localStorage). No account, no server.
 */

import { isValidKey } from './license.js';

const KEY_LICENCE = 'ogc-licence';
const KEY_BILLS = 'ogc-saved-bills';
const KEY_RATE = 'ogc-last-rate';

/** True when a valid licence key is stored. */
export function isActive() {
  try {
    return isValidKey(localStorage.getItem(KEY_LICENCE));
  } catch {
    return false;
  }
}

/** Store a licence key. Returns true when it was valid. */
export function activate(key) {
  if (!isValidKey(key)) return false;
  try {
    localStorage.setItem(KEY_LICENCE, String(key).trim().toUpperCase());
    return true;
  } catch {
    return false;
  }
}

/** Remove the licence key. */
export function deactivate() {
  try { localStorage.removeItem(KEY_LICENCE); } catch { /* ignore */ }
}

/** Saved bills, newest first. */
export function listBills() {
  try {
    const raw = localStorage.getItem(KEY_BILLS);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/** Save a bill. Keeps the most recent 50. */
export function saveBill(bill) {
  const bills = listBills();
  bills.unshift({ ...bill, savedAt: new Date().toISOString() });
  try {
    localStorage.setItem(KEY_BILLS, JSON.stringify(bills.slice(0, 50)));
  } catch { /* ignore */ }
  return bills.length;
}

/** Delete a saved bill by index. */
export function deleteBill(index) {
  const bills = listBills();
  bills.splice(index, 1);
  try { localStorage.setItem(KEY_BILLS, JSON.stringify(bills)); } catch { /* ignore */ }
}

/** Remember the last rate used, so the counter does not retype it. */
export function rememberRate(rate) {
  try { localStorage.setItem(KEY_RATE, String(rate)); } catch { /* ignore */ }
}

/** The last rate used, or null. */
export function lastRate() {
  try {
    const v = Number(localStorage.getItem(KEY_RATE));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
