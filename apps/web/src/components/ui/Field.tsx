import { forwardRef, type InputHTMLAttributes } from 'react';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error: string };

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ id, label, error, ...props }, ref) {
  return <div className="field"><label htmlFor={id}>{label}</label><input ref={ref} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...props} />{error && <span className="field-error" id={`${id}-error`}>{error}</span>}</div>;
});
