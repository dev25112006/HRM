'use client';

import type { InputHTMLAttributes } from 'react';
import { forwardRef } from 'react';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className = '', label, description, id, ...props },
  ref
) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <label htmlFor={inputId} className="flex cursor-pointer items-start gap-3">
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        className={`mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary/30 ${className}`}
        {...props}
      />
      {(label || description) && (
        <span className="flex-1">
          {label && <span className="block text-sm font-medium text-foreground">{label}</span>}
          {description && <span className="block text-xs text-muted-foreground">{description}</span>}
        </span>
      )}
    </label>
  );
});
Checkbox.displayName = 'Checkbox';
