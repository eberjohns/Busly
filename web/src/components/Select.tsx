import type { SelectHTMLAttributes } from 'react';
import { PinIcon } from './Icons';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  options: readonly SelectOption[];
}

export function Select({ options, className = '', ...rest }: SelectProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <PinIcon className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted" />
      <select
        className="min-h-[44px] w-full appearance-none rounded-control bg-cell py-2.5 pl-10 pr-9 text-base font-medium text-primary"
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <span
        className="pointer-events-none absolute right-3.5 text-xs text-muted"
        aria-hidden="true"
      >
        ▾
      </span>
    </div>
  );
}
