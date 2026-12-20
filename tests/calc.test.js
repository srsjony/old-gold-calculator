import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KARAT_TOUCH,
  FINENESS_TOUCH,
  round,
  touchToAssay,
  assayToTouch,
  averageAssay,
  touchFromKarat,
  touchFromFineness,
  netWeight,
  cornetWeight,
  fineWeightAfterLoss,
  payableAmount,
  quote,
  quoteAll,
  formatINR,
} from '../src/calc.js';

test('karat table matches BIS touch values', () => {
  assert.equal(KARAT_TOUCH[22], 91.6);
  assert.equal(KARAT_TOUCH[18], 75.0);
  assert.equal(KARAT_TOUCH[24], 99.9);
  assert.equal(touchFromKarat(22), 91.6);
  assert.throws(() => touchFromKarat(13), RangeError);
});

test('fineness marks map to touch', () => {
  assert.equal(FINENESS_TOUCH[916], 91.6);
  assert.equal(touchFromFineness(750), 75.0);
  assert.throws(() => touchFromFineness(9999), RangeError);
});

test('touch splits into the BIS assay pair', () => {
  assert.deepEqual(touchToAssay(91.6), { assay1: 91, assay2: 60 });
  assert.deepEqual(touchToAssay(75), { assay1: 75, assay2: 0 });
  assert.deepEqual(touchToAssay(99.9), { assay1: 99, assay2: 90 });
  assert.equal(assayToTouch(91, 60), 91.6);
  assert.throws(() => touchToAssay(101), RangeError);
});

test('average of two assay readings is rounded to 2dp', () => {
  assert.equal(averageAssay(91.4, 91.8), 91.6);
  assert.equal(averageAssay(75.1, 75.0), 75.05);
});

test('net weight removes stones and rejects bad input', () => {
  assert.equal(netWeight(12.5, 2.5), 10);
  assert.throws(() => netWeight(10, 11), RangeError);
  assert.throws(() => netWeight(-1), RangeError);
});

test('cornet weight reproduces the BIS formula exactly', () => {
  // (10 - 0) * (91 + 0.01*60) * 0.01 = 9.16
  assert.equal(cornetWeight(10, 0, 91.6), 9.16);
  // with stones: (12.5 - 2.5) * 0.916 = 9.16
  assert.equal(cornetWeight(12.5, 2.5, 91.6), 9.16);
  // 18K: 10g * 0.75 = 7.5
  assert.equal(cornetWeight(10, 0, 75), 7.5);
});

test('melt loss reduces fine weight proportionally', () => {
  assert.equal(fineWeightAfterLoss(10, 0, 91.6, 0), 9.16);
  assert.equal(fineWeightAfterLoss(10, 0, 91.6, 4), 8.794);
  assert.equal(fineWeightAfterLoss(10, 0, 91.6, 100), 0);
});

test('payable amount is rounded to paise', () => {
  assert.equal(payableAmount(9.16, 7000), 64120);
  assert.equal(payableAmount(1.111, 7000.55), 7777.61);
  assert.throws(() => payableAmount(-1, 7000), RangeError);
});

test('quote returns a full, consistent breakdown', () => {
  const q = quote({ grossWeight: 12.5, returnWeight: 2.5, touch: 91.6, ratePerGram: 7000, meltLossPct: 4 });
  assert.equal(q.netWeight, 10);
  assert.equal(q.fineWeight, 8.794);
  assert.equal(q.amount, 61558);
  assert.equal(q.touch, 91.6);
});

test('quoteAll totals lines', () => {
  const r = quoteAll([
    { label: 'Chain', grossWeight: 10, returnWeight: 0, touch: 91.6, ratePerGram: 7000 },
    { label: 'Ring', grossWeight: 5, returnWeight: 0, touch: 75, ratePerGram: 7000 },
  ]);
  assert.equal(r.lines.length, 2);
  assert.equal(r.totalFine, 12.91);
  assert.equal(r.totalAmount, 90370);
});

test('formatINR uses Indian grouping', () => {
  assert.equal(formatINR(123456.78), '1,23,456.78');
  assert.equal(formatINR(0), '0.00');
});

test('round avoids float noise', () => {
  assert.equal(round(1.005, 2), 1.01);
  assert.equal(round(9.160000000000002, 3), 9.16);
});
