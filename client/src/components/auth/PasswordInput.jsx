import { forwardRef, useState } from 'react';
import { Check, Circle, Eye, EyeSlash } from '@phosphor-icons/react';
import { inputStateClass } from './formStyles';
import { getPasswordStrength } from './validators';

const STRENGTH_STYLE = {
  Weak: 'bg-danger-soft text-danger',
  Okay: 'bg-warning-soft text-warning',
  Strong: 'bg-success-soft text-success',
};

const PasswordInput = forwardRef(function PasswordInput(
  {
    id,
    label,
    value,
    onChange,
    onBlur,
    error,
    helper,
    autoComplete,
    placeholder,
    disabled,
    showStrength = false,
  },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const strengthId = showStrength ? `${id}-strength` : undefined;
  const describedBy = [errorId, helperId, strengthId].filter(Boolean).join(' ') || undefined;

  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          ref={ref}
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`${inputStateClass(Boolean(error))} pr-11`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-subtle hover:text-ink focus-visible:shadow-focus focus-visible:outline-none disabled:pointer-events-none"
        >
          {visible ? <EyeSlash size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>

      {helper && !error && (
        <p id={helperId} className="mt-1.5 text-xs text-ink-muted">
          {helper}
        </p>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 rounded-sm bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      {showStrength && strength && (
        <div id={strengthId} className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-muted">Password strength</span>
            <span className={`rounded-full px-2.5 py-0.5 font-medium ${STRENGTH_STYLE[strength.label]}`}>
              {strength.label}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {strength.checks.map((item) => (
              <li
                key={item.key}
                className={`flex items-center gap-1.5 ${item.met ? 'text-success font-medium' : 'text-ink-muted'}`}
              >
                {item.met ? (
                  <Check size={13} weight="bold" aria-hidden="true" />
                ) : (
                  <Circle size={13} aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
});

export default PasswordInput;
