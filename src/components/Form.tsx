import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Select, type SelectOption } from './Select';

interface FieldProps {
  label?: ReactNode;
  htmlFor?: string;
  action?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

/** One form field: label (with an optional inline action), control, error, hint and footer. */
export function Field({ label, htmlFor, action, error, hint, footer, children }: FieldProps) {
  return (
    <div className="field">
      {action !== undefined ? (
        <div className="field-head">
          {label !== undefined && <label htmlFor={htmlFor}>{label}</label>}
          {action}
        </div>
      ) : (
        label !== undefined && <label htmlFor={htmlFor}>{label}</label>
      )}
      {children}
      {error !== undefined && <span className="form-error">{error}</span>}
      {hint !== undefined && <span className="hint">{hint}</span>}
      {footer}
    </div>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="form-row">{children}</div>;
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p className="form-error" role="alert">
      {children}
    </p>
  );
}

export function FormMore({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="form-more">
      <summary>{summary}</summary>
      <div className="form-grid">{children}</div>
    </details>
  );
}

interface FormActionsProps {
  label: ReactNode;
  busy?: boolean;
  busyLabel?: ReactNode;
  disabled?: boolean;
  type?: 'submit' | 'button';
  onClick?: () => void;
  variant?: 'primary' | 'default';
  onCancel?: () => void;
  cancelLabel?: string;
  cancelDisabled?: boolean;
  children?: ReactNode;
}

/** Submit button with an optional cancel button and extra inline controls. */
export function FormActions({
  label,
  busy,
  busyLabel = 'Saving…',
  disabled,
  type = 'submit',
  onClick,
  variant = 'primary',
  onCancel,
  cancelLabel = 'Cancel',
  cancelDisabled,
  children,
}: FormActionsProps) {
  return (
    <div className="form-actions">
      <button
        className={`btn${variant === 'primary' ? ' btn-primary' : ''}`}
        type={type}
        disabled={busy || disabled}
        onClick={onClick}
      >
        {busy ? busyLabel : label}
      </button>
      {onCancel && (
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={cancelDisabled}>
          {cancelLabel}
        </button>
      )}
      {children}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  id: string;
  label: ReactNode;
  action?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  footer?: ReactNode;
}

export function TextField({ id, label, action, error, hint, footer, ...input }: TextFieldProps) {
  return (
    <Field label={label} htmlFor={id} action={action} error={error} hint={hint} footer={footer}>
      <input id={id} className="input" {...input} />
    </Field>
  );
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'> {
  id: string;
  label: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
}

export function TextAreaField({ id, label, error, hint, ...textarea }: TextAreaFieldProps) {
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <textarea id={id} className="textarea" {...textarea} />
    </Field>
  );
}

interface SelectFieldProps {
  id?: string;
  label: ReactNode;
  action?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function SelectField({
  id,
  label,
  action,
  error,
  hint,
  value,
  options,
  onChange,
  placeholder,
  disabled,
}: SelectFieldProps) {
  return (
    <Field label={label} htmlFor={id} action={action} error={error} hint={hint}>
      <Select
        id={id}
        value={value}
        options={options}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
      />
    </Field>
  );
}
