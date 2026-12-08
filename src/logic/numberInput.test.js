import { describe, it, expect } from 'vitest';
import {
  clampNumber,
  isValidDraftInput,
  parseNumberDraft,
  roundToStep,
  stepNumberValue,
} from './numberInput.js';

describe('numberInput helpers', () => {
  it('allows empty string and partial numeric drafts without rejecting them', () => {
    expect(isValidDraftInput('', { allowDecimal: false, allowNegative: false })).toBe(true);
    expect(isValidDraftInput('12', { allowDecimal: false, allowNegative: false })).toBe(true);
    expect(isValidDraftInput('1.5', { allowDecimal: false, allowNegative: false })).toBe(false);
    expect(isValidDraftInput('abc', { allowDecimal: true, allowNegative: true })).toBe(false);

    expect(isValidDraftInput('', { allowDecimal: true, allowNegative: true })).toBe(true);
    expect(isValidDraftInput('-', { allowDecimal: true, allowNegative: true })).toBe(true);
    expect(isValidDraftInput('1.', { allowDecimal: true, allowNegative: true })).toBe(true);
    expect(isValidDraftInput('1,', { allowDecimal: true, allowNegative: true })).toBe(true);
    expect(isValidDraftInput('-0,5', { allowDecimal: true, allowNegative: true })).toBe(true);
    expect(isValidDraftInput('1.2.3', { allowDecimal: true, allowNegative: true })).toBe(false);
  });

  it('parses dot and comma decimals and returns null for empty or incomplete drafts', () => {
    expect(parseNumberDraft('')).toBeNull();
    expect(parseNumberDraft('-')).toBeNull();
    expect(parseNumberDraft('.')).toBeNull();
    expect(parseNumberDraft('-.')).toBeNull();
    expect(parseNumberDraft('4')).toBe(4);
    expect(parseNumberDraft('0.5')).toBe(0.5);
    expect(parseNumberDraft('0,5')).toBe(0.5);
    expect(parseNumberDraft('-1,5')).toBe(-1.5);
  });

  it('steps values cleanly with decimal steps and respects min/max bounds', () => {
    expect(stepNumberValue(4, 1, { step: 1, min: 1, max: 6 })).toBe(5);
    expect(stepNumberValue(6, 1, { step: 1, min: 1, max: 6 })).toBe(6);
    expect(stepNumberValue(1, -1, { step: 1, min: 1, max: 6 })).toBe(1);

    expect(stepNumberValue(0, 1, { step: 0.5 })).toBe(0.5);
    expect(stepNumberValue(0.5, 1, { step: 0.5 })).toBe(1);
    expect(stepNumberValue(0, -1, { step: 0.5 })).toBe(-0.5);
    expect(roundToStep(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(clampNumber(12, 1, 8)).toBe(8);
    expect(clampNumber(-3, 1, 8)).toBe(1);
  });
});
