import React, { useEffect, useState } from 'react';

interface NumericFieldProps {
  value: number;
  min?: number;
  max?: number;
  placeholder?: string;
  ariaLabel: string;
  onChange: (nextValue: number) => void;
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
}

/**
 * Clean integer-only dark-friendly input:
 * - No spinner/stepper arrows or icons
 * - Strictly accepts whole-number digits only (0-9), blocks '.', '-', 'e', letters, and decimals on paste
 * - Uses numeric keypad on mobile via inputMode="numeric"
 */
export const NumericField: React.FC<NumericFieldProps> = ({
  value,
  min = 0,
  max = 99999,
  placeholder,
  ariaLabel,
  onChange,
  style,
  inputStyle
}) => {
  const safeInt = Math.round(value);
  const [draft, setDraft] = useState(String(safeInt));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(Math.round(value)));
    }
  }, [value, focused]);

  const clampInt = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

  const commit = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length > 0) {
      const next = clampInt(parseInt(digits, 10));
      onChange(next);
      setDraft(String(next));
    } else {
      setDraft(String(Math.round(value)));
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        alignItems: 'center',
        ...style
      }}
    >
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit(draft);
            (e.currentTarget as HTMLInputElement).blur();
            return;
          }
          if (e.key === 'Escape') {
            setDraft(String(Math.round(value)));
            (e.currentTarget as HTMLInputElement).blur();
            return;
          }
          // Block non-digit characters (allow navigation/editing/clipboard shortcuts)
          const allowed = [
            'Backspace',
            'Delete',
            'ArrowLeft',
            'ArrowRight',
            'Tab',
            'Home',
            'End'
          ];
          if (
            !e.ctrlKey &&
            !e.metaKey &&
            !allowed.includes(e.key) &&
            !/^[0-9]$/.test(e.key)
          ) {
            e.preventDefault();
          }
        }}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          setDraft(digits);
          if (digits.length > 0) {
            const parsed = parseInt(digits, 10);
            if (parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }
        }}
        style={{
          width: '100%',
          minWidth: 0,
          border: 'none',
          background: 'transparent',
          color: '#ffffff',
          fontSize: 14,
          outline: 'none',
          padding: 0,
          ...inputStyle
        }}
      />
    </div>
  );
};
