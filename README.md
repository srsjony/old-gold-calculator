# Old Gold Calculator

A free, offline-capable web calculator that Indian jewellers and hallmarking
centres use to quote old gold purchases at the counter.

Enter gross weight, stones, purity and your 24K buying rate. It returns net
weight, fine gold (cornet) weight and the exact amount payable, rounded to the
paise.

## Why this exists

Buying old gold is the highest-risk transaction at a jewellery counter: the
customer is watching, the purity is uncertain, and the arithmetic decides
whether the shop makes or loses money. Most shops do it on paper or in their
head.

The cornet-weight calculation here is not invented. It is lifted from the BIS
3.1 hallmarking-centre software's touch-certificate screen
(`frmTouchCertificate.txtReturnWeight_Leave`):

```
cornetWeight = (weight - returnWeight) * (assay1 + 0.01 * assay2) * 0.01
```

where `assay1` is the integer part and `assay2` the two decimal digits of the
average of the two assay readings. So touch 91.6 is stored as assay1 91,
assay2 60, and the factor is 0.916.

## What it does

- Karat chips (24K, 22K, 18K, 14K, 9K) mapped to BIS touch values
- BIS fineness marks (999, 995, 916, 875, 835, 750, 708, 585, 417, 375)
- Free-form touch entry
- Stones / non-gold weight deduction
- Melt loss / wastage percentage deduction
- Multi-item bill with running total
- **Printable old-gold purchase voucher** with seller name, phone, PAN/ID, HUID,
  test method, voucher number, declaration and signature lines
- Compliance prompts: PAN/Form 60-97 and no-cash warning at ₹2 lakh and above
- UPI payment panel (₹299/month, ₹2,999/year) with QR and `upi://` deep link
- Installable PWA, works offline after first load

## Why the voucher, not just the calculator

Market validation (see `old-gold-calculator-market-validation.md`) found the
calculator alone is a commodity — Jwero already gives one away free with the
formula published, and every jewellery ERP has an old-gold module. What is
missing is the **paperwork**: Google autocomplete shows recurring demand for
"old gold purchase bill format", "old gold purchase declaration form" and
"old gold purchase rcm".

So the wedge is a free calculator that outputs a compliant, printable purchase
voucher. The calculator is the top of the funnel; the voucher is the thing a
shop actually needs on record.

## Run it

```bash
npm test          # 12 unit tests over the calculation engine
npm run serve     # static server on http://localhost:4173
```

No build step. No dependencies. Plain ES modules.

## Layout

```
src/calc.js       calculation engine (the tested core)
tests/calc.test.js
docs/             the deployable static site (GitHub Pages source)
  index.html
  app.js          UI wiring
  calc.js         copy of the engine (browser needs it beside app.js)
  voucher.html    printable purchase voucher
  styles.css
  sw.js           offline cache
  manifest.json
  icon.svg
  upi-299.png     UPI QR, ₹299/month
  upi-2999.png    UPI QR, ₹2,999/year
```

`src/calc.js` and `docs/calc.js` must stay identical. `npm test` runs against
`src/calc.js`; the browser loads `docs/calc.js`.

## Pricing

Free tier is the whole calculator and voucher. The ₹299/month (or ₹2,999/year)
Shop tier adds a saved purchase register (search, running total, CSV export),
rate memory and a licence key.

**Honest position:** the calculator alone is a commodity — Jwero gives one away
free and every jewellery ERP has an old-gold module. The paid object is the
record: a searchable, exportable purchase register a shop can produce at a BIS
audit. The free calculator is the front door; the register is the product.

## Licence keys

```bash
node scripts/make-keys.mjs            # 10 random keys
node scripts/make-keys.mjs SHOP       # the key for the body "SHOP"
node scripts/make-keys.mjs --check OGC-SHOP-XTQY
```

Give one key per paying shop. The key is checked in the browser (a checksum,
not a server) — a client-side gate for a ₹299 product, not a security boundary.

## Status

- Engine: tested, 17/17 passing (12 calculation + 5 licence)
- Site: built, verified in a real browser (12.5 g / 2.5 g stones / 91.6 touch /
  4% loss / ₹7000 per g → 10.000 g net, 8.794 g fine, ₹61,558.00)
- Voucher: verified end to end, including the ₹2 lakh compliance warning
- Shop tier: licence gate, saved bills and rate memory verified on production
- Offline: service worker registered and controlling
- Payments: UPI QR + deep link live at the UPI ID `8981333855@icici`
  (taken from the user's own HUID billing app config; needs confirmation)
- Gateway (Razorpay/Cashfree): not applied for yet, needs the user's KYC
