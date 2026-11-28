import type { InputHTMLAttributes } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
}

export function Checkbox({ label, id, className = '', ...rest }: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-3 text-base font-medium text-primary ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        className="h-5 w-5 rounded border-muted accent-primary"
        {...rest}
      />
      <span>{label}</span>
    </label>
  );
}
