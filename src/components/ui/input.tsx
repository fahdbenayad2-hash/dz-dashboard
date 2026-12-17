import type { InputHTMLAttributes } from 'react';
import { classNames } from '@/lib/utils';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={classNames(
        'flex h-10 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-soft)] backdrop-blur-md px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] transition-[border-color,box-shadow] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/35 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
