import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Package, PackageSearch, Search, type LucideIcon } from 'lucide-react';
import type { Order, TrackingOrder } from '@/types';
import { Dialog } from '@/components/ui/dialog';
import { navigationGroups } from '@/config/navigation';
import { formatCurrency } from '@/lib/utils';
import { buildSearchResults, type SearchResult } from '@/lib/quickSearch';

const groupIcons: Record<SearchResult['group'], LucideIcon> = {
  page: Search,
  order: ClipboardList,
  tracking: Package,
  product: PackageSearch,
};
const groupLabels: Record<SearchResult['group'], string> = {
  page: 'الصفحات',
  order: 'الطلبات المعلقة',
  tracking: 'التتبع',
  product: 'المنتجات',
};

export function QuickSearch({ open, onClose, orders, tracking }: { open: boolean; onClose: () => void; orders: Order[]; tracking: TrackingOrder[] }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const pages = useMemo(() => navigationGroups.flatMap(group => group.items), []);
  const results = useMemo(() => buildSearchResults(query, { pages, orders, tracking }), [query, pages, orders, tracking]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [open]);

  const close = () => { setQuery(''); setActive(0); onClose(); };
  const go = (result: SearchResult) => { close(); navigate(result.to); };

  return (
    <Dialog open={open} onClose={close} title="بحث سريع" className="max-w-xl">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            ref={input}
            value={query}
            onChange={event => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={event => {
              if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => Math.min(i + 1, results.length - 1)); }
              if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
              if (event.key === 'Enter' && results[active]) { event.preventDefault(); go(results[active]); }
            }}
            placeholder="رقم الطلب، الهاتف، اسم العميل، منتج أو صفحة..."
            aria-label="بحث"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="quick-search-results"
            aria-activedescendant={results[active] ? `quick-search-${active}` : undefined}
            className="h-12 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-soft)] pe-4 ps-11 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          />
        </div>
        <ul id="quick-search-results" role="listbox" className="max-h-[50vh] space-y-1 overflow-y-auto">
          {results.map((result, index) => {
            const Icon = groupIcons[result.group];
            const header = index === 0 || results[index - 1].group !== result.group;
            return (
              <li key={result.key} role="presentation">
                {header && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold text-[var(--color-text-muted)]">{groupLabels[result.group]}</p>}
                <button
                  id={`quick-search-${index}`}
                  role="option"
                  aria-selected={index === active}
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(result)}
                  className={`flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-start text-sm transition-colors ${index === active ? 'bg-[var(--color-hover)]' : ''}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-soft)] ring-1 ring-[var(--color-border)]"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{result.title}</span>
                    {result.subtitle && <span className="block truncate text-xs text-[var(--color-text-muted)]">{result.subtitle}</span>}
                  </span>
                  {result.amount !== undefined && <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">{formatCurrency(result.amount)}</span>}
                </button>
              </li>
            );
          })}
          {query.trim().length >= 2 && results.length === 0 && <li className="py-6 text-center text-sm text-[var(--color-text-muted)]">لا توجد نتائج</li>}
          {query.trim().length < 2 && <li className="py-4 text-center text-xs text-[var(--color-text-muted)]">اكتب حرفين على الأقل. الأسهم للتنقل وEnter للفتح.</li>}
        </ul>
      </div>
    </Dialog>
  );
}
