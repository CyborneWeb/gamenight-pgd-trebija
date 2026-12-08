/**
 * Pure numeric parsing, validation, rounding, clamping, and stepping helpers
 * used by NumberInput so free-form draft editing works predictably on mobile & desktop.
 */

export function roundToStep(num, step = 1) {
  const stepStr = String(step);
  const dotIdx = stepStr.indexOf('.');
  const decimals = dotIdx === -1 ? 0 : stepStr.length - dotIdx - 1;
  const factor = 10 ** Math.max(decimals, 2);
  const rounded = Math.round(num * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clampNumber(num, min, max) {
  let result = num;
  if (typeof min === 'number' && Number.isFinite(min)) {
    result = Math.max(min, result);
  }
  if (typeof max === 'number' && Number.isFinite(max)) {
    result = Math.min(max, result);
  }
  return result;
}

export function isValidDraftInput(raw, { allowDecimal = false, allowNegative = false } = {}) {
  if (raw === '') return true;
  if (allowDecimal) {
    return allowNegative ? /^-?\d*[.,]?\d*$/.test(raw) : /^\d*[.,]?\d*$/.test(raw);
  }
  return allowNegative ? /^-?\d*$/.test(raw) : /^\d*$/.test(raw);
}

export function parseNumberDraft(raw) {
  const trimmed = String(raw ?? '').trim().replace(',', '.');
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function stepNumberValue(currentVal, direction, { step = 1, min, max } = {}) {
  const base = Number.isFinite(currentVal) ? currentVal : (typeof min === 'number' ? min : 0);
  const next = roundToStep(base + direction * step, step);
  return clampNumber(next, min, max);
}
