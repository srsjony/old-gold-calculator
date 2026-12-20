/**
 * Old Gold Purchase Calculator — calculation engine.
 *
 * Domain logic for Indian jewellers buying old gold from a customer.
 *
 * The fine-gold (cornet) weight formula is taken from the BIS 3.1
 * hallmarking-centre software (frmTouchCertificate.txtReturnWeight_Leave):
 *
 *   cornetWeight = (weight - returnWeight) * (assay1 + 0.01 * assay2) * 0.01
 *
 * where assay1 is the integer part and assay2 the two decimal digits of the
 * average of the two assay readings (so touch 91.6 -> assay1 91, assay2 60
 * -> purity 0.916).
 *
 * All money is computed in paise (integers) to avoid float drift.
 */

/** Karat -> touch (purity out of 100). 24K = 99.9 by BIS convention. */
export const KARAT_TOUCH = Object.freeze({
  24: 99.9,
  23: 95.8,
  22: 91.6,
  21: 87.5,
  20: 83.3,
  18: 75.0,
  17: 70.8,
  16: 66.6,
  14: 58.5,
  12: 50.0,
  10: 41.7,
  9: 37.5,
});

/** BIS hallmark fineness marks -> touch. */
export const FINENESS_TOUCH = Object.freeze({
  999: 99.9,
  995: 99.5,
  916: 91.6,
  875: 87.5,
  835: 83.5,
  750: 75.0,
  708: 70.8,
  585: 58.5,
  417: 41.7,
  375: 37.5,
});

/** Round to n decimals without float noise. */
export function round(value, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Split a touch value into the assay1 / assay2 pair the BIS software stores.
 * touch 91.6 -> { assay1: 91, assay2: 60 }
 * touch 75   -> { assay1: 75, assay2: 0 }
 */
export function touchToAssay(touch) {
  if (!Number.isFinite(touch) || touch < 0 || touch > 100) {
    throw new RangeError('touch must be between 0 and 100');
  }
  const fixed = round(touch, 2).toFixed(2); // "91.60"
  const [whole, frac] = fixed.split('.');
  return { assay1: Number(whole), assay2: Number(frac) };
}

/** Rebuild a touch value from an assay1 / assay2 pair. */
export function assayToTouch(assay1, assay2) {
  return round(Number(assay1) + 0.01 * Number(assay2), 2);
}

/** Average of the two assay readings, as the BIS software computes it. */
export function averageAssay(firstValue, secondValue) {
  return round((Number(firstValue) + Number(secondValue)) / 2, 2);
}

/** Touch from a karat value. Throws for an unknown karat. */
export function touchFromKarat(karat) {
  const touch = KARAT_TOUCH[Number(karat)];
  if (touch === undefined) throw new RangeError(`unknown karat: ${karat}`);
  return touch;
}

/** Touch from a BIS fineness mark. Throws for an unknown fineness. */
export function touchFromFineness(fineness) {
  const touch = FINENESS_TOUCH[Number(fineness)];
  if (touch === undefined) throw new RangeError(`unknown fineness: ${fineness}`);
  return touch;
}

/**
 * Net gold weight after removing stones / non-gold parts.
 * Both weights in grams.
 */
export function netWeight(grossWeight, returnWeight = 0) {
  const gross = Number(grossWeight);
  const ret = Number(returnWeight);
  if (!Number.isFinite(gross) || gross < 0) throw new RangeError('gross weight must be >= 0');
  if (!Number.isFinite(ret) || ret < 0) throw new RangeError('return weight must be >= 0');
  if (ret > gross) throw new RangeError('return weight cannot exceed gross weight');
  return round(gross - ret, 3);
}

/**
 * Fine gold (cornet) weight in grams.
 * The exact BIS formula, with the assay split applied.
 */
export function cornetWeight(grossWeight, returnWeight, touch) {
  const net = netWeight(grossWeight, returnWeight);
  const { assay1, assay2 } = touchToAssay(touch);
  const fine = net * (assay1 + 0.01 * assay2) * 0.01;
  return round(fine, 3);
}

/**
 * Fine gold weight after a melt-loss / wastage deduction.
 * meltLossPct is a percentage of the net gold weight (e.g. 4 -> 4%).
 */
export function fineWeightAfterLoss(grossWeight, returnWeight, touch, meltLossPct = 0) {
  const net = netWeight(grossWeight, returnWeight);
  const loss = clamp(Number(meltLossPct) || 0, 0, 100);
  const kept = net * (1 - loss / 100);
  const { assay1, assay2 } = touchToAssay(touch);
  return round(kept * (assay1 + 0.01 * assay2) * 0.01, 3);
}

/**
 * Amount payable, in rupees, rounded to the paise.
 * ratePerGram is the jeweller's buying rate for 24K (fine) gold.
 */
export function payableAmount(fineGrams, ratePerGram) {
  const fine = Number(fineGrams);
  const rate = Number(ratePerGram);
  if (!Number.isFinite(fine) || fine < 0) throw new RangeError('fine weight must be >= 0');
  if (!Number.isFinite(rate) || rate < 0) throw new RangeError('rate must be >= 0');
  return Math.round(fine * rate * 100) / 100;
}

/**
 * Full quote for one old-gold line.
 *
 * @param {object} input
 * @param {number} input.grossWeight   gross weight in grams
 * @param {number} [input.returnWeight] stones / non-gold weight in grams
 * @param {number} input.touch          purity out of 100
 * @param {number} input.ratePerGram    24K buying rate per gram
 * @param {number} [input.meltLossPct]  wastage / melt loss percentage
 */
export function quote({
  grossWeight,
  returnWeight = 0,
  touch,
  ratePerGram,
  meltLossPct = 0,
}) {
  const net = netWeight(grossWeight, returnWeight);
  const fine = fineWeightAfterLoss(grossWeight, returnWeight, touch, meltLossPct);
  const amount = payableAmount(fine, ratePerGram);
  return {
    grossWeight: round(Number(grossWeight), 3),
    returnWeight: round(Number(returnWeight), 3),
    netWeight: net,
    touch: round(Number(touch), 2),
    meltLossPct: round(clamp(Number(meltLossPct) || 0, 0, 100), 2),
    fineWeight: fine,
    ratePerGram: round(Number(ratePerGram), 2),
    amount,
  };
}

/**
 * Quote a list of lines and total them.
 * Each line takes the same shape as quote() plus an optional label.
 */
export function quoteAll(lines) {
  const quoted = lines.map((line) => ({ ...quote(line), label: line.label ?? '' }));
  const totalFine = round(quoted.reduce((sum, l) => sum + l.fineWeight, 0), 3);
  const totalAmount = round(quoted.reduce((sum, l) => sum + l.amount, 0), 2);
  return { lines: quoted, totalFine, totalAmount };
}

/** Indian number formatting: 1,23,456.78 */
export function formatINR(value) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}
