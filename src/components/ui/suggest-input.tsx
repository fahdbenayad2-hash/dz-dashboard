import { useId, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { suggest } from '@/lib/suggest';
import { classNames } from '@/lib/utils';

/** Search box that proposes matching options while typing. */
export function SuggestInput({ value, onChange, options, placeholder, className }: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = useMemo(() => suggest(value, options).filter(option => option !== value), [value, options]);
  const show = open && matches.length > 0;
  const pick = (option: string) => { onChange(option); setOpen(false); setActive(-1); };

  return (
    <div className={classNames('relative', className)}>
      <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
      <input
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${id}-${active}` : undefined}
        onChange={event => { onChange(event.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={event => {
          if (!show) return;
          if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => Math.min(i + 1, matches.length - 1)); }
          else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
          else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); pick(matches[active]); }
          else if (event.key === 'Escape') setOpen(false);
        }}
        className="flex h-10 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-soft)] pe-9 ps-10 text-sm text-[var(--color-text)] backdrop-blur-md placeholder:text-[var(--color-text-muted)] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/35"
      />
      {value && (
        <button type="button" aria-label="مسح البحث" onClick={() => pick('')} className="absolute left-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-text)]">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      {show && (
        <ul id={`${id}-list`} role="listbox" className="glass-dialog absolute inset-x-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-[20px] border border-[var(--color-panel-border)] p-1.5 shadow-2xl">
          {matches.map((option, index) => (
            <li
              key={option}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={event => { event.preventDefault(); pick(option); }}
              onMouseEnter={() => setActive(index)}
              className={classNames('cursor-pointer truncate rounded-[14px] px-3 py-2 text-sm', index === active && 'bg-[var(--color-hover)]')}
              title={option}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
