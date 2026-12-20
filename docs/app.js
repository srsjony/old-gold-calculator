import {
  quote,
  quoteAll,
  touchFromKarat,
  touchFromFineness,
  formatINR,
  round,
} from './calc.js';
import * as shop from './shop.js';
import * as analytics from './analytics.js';

const $ = (id) => document.getElementById(id);

const gross = $('gross');
const stones = $('stones');
const touch = $('touch');
const fineness = $('fineness');
const rate = $('rate');
const loss = $('loss');

const outNet = $('outNet');
const outFine = $('outFine');
const outAmount = $('outAmount');
const resultNote = $('resultNote');

const chips = [...document.querySelectorAll('#karatChips .chip')];
const billWrap = $('billWrap');
const billBody = $('billBody');
const billFine = $('billFine');
const billAmount = $('billAmount');

/** Lines added to the bill. */
let bill = [];

/** Funnel: count only the first completed quote per page load. */
let quotedOnce = false;

/** Read a numeric field, defaulting to 0. */
function num(el) {
  const v = Number(el.value);
  return Number.isFinite(v) ? v : 0;
}

/** Highlight the chip matching the current touch value. */
function syncChips() {
  const t = num(touch);
  chips.forEach((chip) => {
    const k = Number(chip.dataset.karat);
    chip.classList.toggle('active', Math.abs(touchFromKarat(k) - t) < 0.005);
  });
}

/** Validate and compute the current quote. Returns null when incomplete. */
function currentQuote() {
  const g = num(gross);
  const s = num(stones);
  const t = num(touch);
  const r = num(rate);
  const l = num(loss);

  if (g <= 0) return { incomplete: 'Enter a gross weight to get a quote.' };
  if (s > g) return { error: 'Stones / non-gold weight cannot exceed the gross weight.' };
  if (t <= 0 || t > 100) return { error: 'Enter a purity (touch) between 0 and 100.' };
  if (r <= 0) return { incomplete: 'Enter your 24K buying rate per gram.' };

  return { value: quote({ grossWeight: g, returnWeight: s, touch: t, ratePerGram: r, meltLossPct: l }) };
}

/** Render the live result panel. */
function render() {
  syncChips();

  const res = currentQuote();

  if (res.error) {
    outNet.innerHTML = '—';
    outFine.innerHTML = '—';
    outAmount.textContent = '—';
    resultNote.textContent = res.error;
    resultNote.classList.add('warn');
    return;
  }

  if (res.incomplete) {
    const g = num(gross);
    const s = num(stones);
    const t = num(touch);
    outNet.innerHTML = g > 0 ? `${round(Math.max(g - s, 0), 3).toFixed(3)} <small>g</small>` : '0.000 <small>g</small>';
    outFine.innerHTML = g > 0 && t > 0 ? `${round((g - s) * t / 100, 3).toFixed(3)} <small>g</small>` : '0.000 <small>g</small>';
    outAmount.textContent = '₹0.00';
    resultNote.textContent = res.incomplete;
    resultNote.classList.remove('warn');
    return;
  }

  const q = res.value;
  if (!quotedOnce) { quotedOnce = true; analytics.hit('quotes'); }
  outNet.innerHTML = `${q.netWeight.toFixed(3)} <small>g</small>`;
  outFine.innerHTML = `${q.fineWeight.toFixed(3)} <small>g</small>`;
  outAmount.textContent = `₹${formatINR(q.amount)}`;
  resultNote.classList.remove('warn');
  resultNote.textContent =
    `${q.netWeight.toFixed(3)} g net at ${q.touch} touch` +
    (q.meltLossPct > 0 ? `, after ${q.meltLossPct}% melt loss` : '') +
    ` = ${q.fineWeight.toFixed(3)} g fine × ₹${formatINR(q.ratePerGram)}/g.`;
}

/** Add the current quote to the bill. */
function addLine() {
  const res = currentQuote();
  if (!res.value) {
    resultNote.textContent = res.error || res.incomplete || 'Nothing to add yet.';
    resultNote.classList.add('warn');
    return;
  }
  bill.push({ ...res.value, label: `Item ${bill.length + 1}` });
  renderBill();
}

/** Draw the bill table and totals. */
function renderBill() {
  if (bill.length === 0) {
    billWrap.hidden = true;
    return;
  }
  billWrap.hidden = false;
  billBody.innerHTML = '';

  bill.forEach((line, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${line.netWeight.toFixed(3)} g</td>
      <td>${line.touch}</td>
      <td>${line.fineWeight.toFixed(3)}</td>
      <td>₹${formatINR(line.amount)}</td>
      <td><button class="rm" type="button" aria-label="Remove line ${i + 1}">✕</button></td>`;
    tr.querySelector('.rm').addEventListener('click', () => {
      bill.splice(i, 1);
      renderBill();
    });
    billBody.appendChild(tr);
  });

  const totals = quoteAll(bill.map(({ label, ...rest }) => rest));
  billFine.textContent = totals.totalFine.toFixed(3);
  billAmount.textContent = `₹${formatINR(totals.totalAmount)}`;
  renderCompliance();
}

/** Reset the form. */
function reset() {
  [gross, stones, touch, fineness, rate, loss].forEach((el) => { el.value = ''; });
  render();
}

// --- events -------------------------------------------------------------

[gross, stones, touch, rate, loss].forEach((el) => el.addEventListener('input', render));

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    touch.value = touchFromKarat(Number(chip.dataset.karat));
    fineness.value = '';
    render();
  });
});

fineness.addEventListener('change', () => {
  if (fineness.value) touch.value = touchFromFineness(Number(fineness.value));
  render();
});

$('resetBtn').addEventListener('click', reset);
$('addLineBtn').addEventListener('click', addLine);
$('printBtn').addEventListener('click', () => window.print());

render();

// Offline support — the calculator keeps working with no network.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// --- payment panel ------------------------------------------------------

const UPI_ID = '8981333855@icici';
const PAYEE = 'Old Gold Calculator';
const PLANS = {
  monthly: { amount: 299, qr: 'upi-299.png', label: '₹299' },
  yearly: { amount: 2999, qr: 'upi-2999.png', label: '₹2,999' },
};

const payPanel = $('payPanel');
const payQr = $('payQr');
const payAmount = $('payAmount');
const payLink = $('payLink');
const planChips = [...document.querySelectorAll('.pay-switch .chip')];

/** Build the upi:// deep link for a plan. */
function upiLink(amount) {
  const note = encodeURIComponent('Old Gold Calculator Shop plan');
  return `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(PAYEE)}&am=${amount}&cu=INR&tn=${note}`;
}

/** Show the payment panel for a plan. */
function showPlan(plan) {
  const p = PLANS[plan];
  if (!p) return;
  payQr.src = p.qr;
  payQr.alt = `UPI QR code for ${p.label}`;
  payAmount.textContent = p.label;
  payLink.href = upiLink(p.amount);
  planChips.forEach((c) => c.classList.toggle('active', c.dataset.plan === plan));
}

// --- purchase voucher ---------------------------------------------------

/** Compliance note under the voucher button. */
function renderCompliance() {
  const note = $('complianceNote');
  if (!note) return;
  const total = bill.reduce((s, l) => s + l.amount, 0);
  const bits = [];
  if (total >= 200000) bits.push('₹2 lakh or more: PAN (or Form 60/97) required; cash payment not allowed — use bank transfer or UPI.');
  if (bill.length === 0) bits.push('Add at least one item to the bill, then print the voucher.');
  note.textContent = bits.join(' ');
  note.classList.toggle('warn', total >= 200000);
}

/** Build the voucher payload and open the printable sheet. */
function openVoucher() {
  if (bill.length === 0) {
    resultNote.textContent = 'Add at least one item to the bill first.';
    resultNote.classList.add('warn');
    return;
  }
  const totals = quoteAll(bill.map(({ label, ...rest }) => rest));
  const now = new Date();
  const payload = {
    shop: $('shopName').value.trim(),
    seller: $('sellerName').value.trim(),
    phone: $('sellerPhone').value.trim(),
    id: $('sellerId').value.trim(),
    huid: $('huid').value.trim().toUpperCase(),
    method: $('testMethod').value,
    date: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    vno: `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
    lines: bill,
    totalFine: totals.totalFine,
    totalAmount: totals.totalAmount,
  };
  sessionStorage.setItem('ogc-voucher', JSON.stringify(payload));
  analytics.hit('vouchers');
  window.open('voucher.html', '_blank');
}

$('voucherBtn').addEventListener('click', openVoucher);

$('buyBtn').addEventListener('click', () => {
  payPanel.hidden = false;
  showPlan('monthly');
  payPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('payClose').addEventListener('click', () => { payPanel.hidden = true; });

planChips.forEach((chip) => {
  chip.addEventListener('click', () => showPlan(chip.dataset.plan));
});

// --- shop tier ----------------------------------------------------------

const shopPanel = $('shop');
const shopBills = $('shopBills');
const shopEmpty = $('shopEmpty');
const saveBillBtn = $('saveBillBtn');
const licenceKey = $('licenceKey');
const licenceNote = $('licenceNote');

/** Reflect the licence state in the UI. */
function renderShopState() {
  const on = shop.isActive();
  shopPanel.hidden = !on;
  saveBillBtn.hidden = !on;
  if (on) {
    const r = shop.lastRate();
    if (r && !rate.value) rate.value = r;
    renderSavedBills();
  }
}

/** Draw the saved-bills list, filtered by the register search. */
function renderSavedBills() {
  const all = shop.listBills();
  const q = ($('shopSearch')?.value || '').trim().toLowerCase();
  const bills = q
    ? all.filter((b) => {
        const when = new Date(b.savedAt).toLocaleString('en-IN').toLowerCase();
        return (b.seller || '').toLowerCase().includes(q)
          || when.includes(q)
          || String(b.totalAmount).includes(q);
      })
    : all;

  shopEmpty.hidden = bills.length > 0;
  shopBills.innerHTML = '';

  const totalEl = $('shopTotal');
  if (totalEl) {
    const sum = bills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
    const fine = bills.reduce((s, b) => s + Number(b.totalFine || 0), 0);
    totalEl.textContent = bills.length
      ? `${bills.length} bill(s) · ${fine.toFixed(3)} g fine · ₹${formatINR(sum)}`
      : '';
  }

  bills.forEach((b, i) => {
    // When a search is active, i is a filtered index — map back to the real one.
    const realIndex = all.indexOf(b);
    const row = document.createElement('div');
    row.className = 'saved-bill';
    const when = new Date(b.savedAt).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
    row.innerHTML = `
      <div>
        <div>${b.seller ? escapeHtml(b.seller) : 'Unnamed'} · ${b.lines.length} item(s)</div>
        <div class="sb-meta">${when} · ${Number(b.totalFine).toFixed(3)} g fine</div>
      </div>
      <div class="sb-actions">
        <span class="sb-amount">₹${formatINR(b.totalAmount)}</span>
        <button class="btn btn-small btn-ghost" type="button" data-load="${realIndex}">Load</button>
        <button class="btn btn-small btn-ghost" type="button" data-del="${realIndex}">✕</button>
      </div>`;
    row.querySelector('[data-load]').addEventListener('click', () => {
      bill = b.lines.slice();
      renderBill();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    row.querySelector('[data-del]').addEventListener('click', () => {
      shop.deleteBill(realIndex);
      renderSavedBills();
    });
    shopBills.appendChild(row);
  });
}

/** CSV-escape one cell. */
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Export the saved bills as a CSV register. */
function exportCsv() {
  const bills = shop.listBills();
  if (bills.length === 0) return;

  const head = [
    'saved_at', 'seller', 'items', 'gross_g', 'stones_g', 'net_g',
    'touch', 'loss_pct', 'fine_g', 'rate_per_g', 'amount',
  ];
  const rows = [head.join(',')];

  bills.forEach((b) => {
    (b.lines || []).forEach((l) => {
      rows.push([
        b.savedAt, csvCell(b.seller || ''), 1,
        l.grossWeight, l.returnWeight, l.netWeight, l.touch,
        l.meltLossPct, l.fineWeight, l.ratePerGram, l.amount,
      ].join(','));
    });
  });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `old-gold-register-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  analytics.hit('exports');
}

/** Minimal HTML escape for seller names. */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

saveBillBtn.addEventListener('click', () => {
  if (bill.length === 0) return;
  const totals = quoteAll(bill.map(({ label, ...rest }) => rest));
  shop.saveBill({
    seller: $('sellerName').value.trim(),
    lines: bill,
    totalFine: totals.totalFine,
    totalAmount: totals.totalAmount,
  });
  // Start the next customer on a clean counter.
  bill = [];
  renderBill();
  renderSavedBills();
  saveBillBtn.textContent = 'Saved ✓';
  setTimeout(() => { saveBillBtn.textContent = 'Save bill'; }, 1400);
});

$('licenceBtn').addEventListener('click', () => {
  const ok = shop.activate(licenceKey.value);
  licenceKey.classList.toggle('ok', ok);
  licenceKey.classList.toggle('bad', !ok);
  licenceNote.textContent = ok
    ? 'Shop tier active on this device.'
    : 'That key is not valid. Check for typos.';
  if (ok) renderShopState();
});

$('shopOffBtn').addEventListener('click', () => {
  shop.deactivate();
  renderShopState();
});

$('shopSearch')?.addEventListener('input', renderSavedBills);
$('exportCsv')?.addEventListener('click', exportCsv);

// Remember the rate for next time (shop tier only).
rate.addEventListener('change', () => {
  if (shop.isActive() && num(rate) > 0) shop.rememberRate(num(rate));
});

renderShopState();
renderCompliance();

// --- share --------------------------------------------------------------

const SHARE_TEXT = 'Free old gold purchase calculator + printable voucher for jewellers: ';
const SHARE_URL = 'https://srsjony.github.io/old-gold-calculator/';

const waShare = $('waShare');
if (waShare) {
  waShare.href = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT + SHARE_URL)}`;
}

const copyLink = $('copyLink');
if (copyLink) {
  copyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      copyLink.textContent = 'Copied ✓';
      setTimeout(() => { copyLink.textContent = 'Copy link'; }, 1400);
    } catch {
      copyLink.textContent = SHARE_URL;
    }
  });
}

// --- funnel counters (no cookies, no PII) -------------------------------

analytics.hit('views');
$('buyBtn').addEventListener('click', () => analytics.hit('pay_clicks'));
