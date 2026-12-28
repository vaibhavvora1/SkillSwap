import { forwardRef } from 'react';
import { inputStateClass } from './formStyles';

const FormField = forwardRef(function FormField(
  { id, label, type = 'text', value, onChange, onBlur, error, helper, autoComplete, placeholder, disabled, required },
  ref,
) {
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        autoComplete={autoComplete}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`mt-1.5 ${inputStateClass(Boolean(error))}`}
      />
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
    </div>
  );
});

export default FormField;
