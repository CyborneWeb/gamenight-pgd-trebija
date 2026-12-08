import React, { useEffect, useState } from 'react';
import { STRINGS } from '../strings.sl.js';
import {
  clampNumber,
  isValidDraftInput,
  parseNumberDraft,
  roundToStep,
  stepNumberValue,
} from '../logic/numberInput.js';

/**
 * Reusable numeric input with built-in arrow buttons (works reliably on mobile & desktop)
 * and free-form draft editing so users can clear the field without forced fallback values.
 */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  allowDecimal = !Number.isInteger(step),
  disabled = false,
  className = '',
  ariaLabel,
  decreaseLabel = STRINGS.common.decreaseValue,
  increaseLabel = STRINGS.common.increaseValue,
}) {
  const allowNegative = typeof min !== 'number' || min < 0;
  const [draft, setDraft] = useState(() => String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const parsedDraft = parseNumberDraft(draft);
  const effectiveValue = parsedDraft !== null ? parsedDraft : value;
  const atMin = typeof min === 'number' && effectiveValue <= min;
  const atMax = typeof max === 'number' && effectiveValue >= max;

  function commitValue(rawDraft) {
    const parsed = parseNumberDraft(rawDraft);
    if (parsed === null) {
      setDraft(String(value));
      return;
    }
    const normalized = allowDecimal ? roundToStep(parsed, step) : Math.trunc(parsed);
    const clamped = clampNumber(normalized, min, max);
    setDraft(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  }

  function handleInputChange(e) {
    const raw = e.target.value;
    if (!isValidDraftInput(raw, { allowDecimal, allowNegative })) {
      return;
    }
    setDraft(raw);

    const parsed = parseNumberDraft(raw);
    if (parsed === null) return;

    const withinMin = typeof min !== 'number' || parsed >= min;
    const withinMax = typeof max !== 'number' || parsed <= max;
    if (withinMin && withinMax) {
      const normalized = allowDecimal ? roundToStep(parsed, step) : Math.trunc(parsed);
      if (normalized !== value) {
        onChange(normalized);
      }
    }
  }

  function handleStep(direction) {
    if (disabled) return;
    const next = stepNumberValue(effectiveValue, direction, { step, min, max });
    setDraft(String(next));
    if (next !== value) {
      onChange(next);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleStep(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleStep(-1);
    } else if (e.key === 'Enter') {
      commitValue(draft);
    }
  }

  return (
    <div className={`number-stepper ${className}`.trim()}>
      <button
        type="button"
        className="number-stepper-btn number-stepper-dec"
        onClick={() => handleStep(-1)}
        disabled={disabled || atMin}
        aria-label={decreaseLabel}
        title={decreaseLabel}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <input
        id={id}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        autoComplete="off"
        spellCheck="false"
        className="number-stepper-input"
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-valuemin={typeof min === 'number' ? min : undefined}
        aria-valuemax={typeof max === 'number' ? max : undefined}
        aria-valuenow={Number.isFinite(effectiveValue) ? effectiveValue : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          commitValue(draft);
        }}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
      />

      <button
        type="button"
        className="number-stepper-btn number-stepper-inc"
        onClick={() => handleStep(1)}
        disabled={disabled || atMax}
        aria-label={increaseLabel}
        title={increaseLabel}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
    </div>
  );
}
