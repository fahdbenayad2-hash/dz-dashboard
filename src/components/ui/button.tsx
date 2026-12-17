import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { classNames } from '@/lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export function Button({ variant = 'default', size = 'md', children, className, ...props }: ButtonProps) {
  return (
    <button
      className={classNames(
        'inline-flex items-center justify-center rounded-full font-semibold transition-[color,background-color,border-color,box-shadow,transform] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45 disabled:pointer-events-none disabled:opacity-50',
        variant === 'default' && 'bg-[var(--color-text)] text-[var(--color-bg)] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)] hover:opacity-90',
        variant === 'outline' && 'border border-[var(--color-border)] bg-[var(--color-soft)] backdrop-blur-md hover:bg-[var(--color-hover)]',
        variant === 'ghost' && 'bg-transparent hover:bg-[var(--color-hover)]',
        variant === 'danger' && 'bg-[var(--color-danger)] text-white hover:bg-red-600',
        size === 'sm' && 'h-8 px-3 text-sm gap-1.5',
        size === 'md' && 'h-10 px-4 text-sm gap-2',
        size === 'lg' && 'h-12 px-6 text-base gap-2',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
