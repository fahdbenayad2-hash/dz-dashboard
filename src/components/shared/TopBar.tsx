import { RefreshCw, Moon, Sun, Menu, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { classNames } from '@/lib/utils';
import { DataHealthIndicator } from '@/components/shared/DataHealthIndicator';
import { getRouteMeta } from '@/config/navigation';

interface TopBarProps {
  onOpenSearch: () => void;
  dark: boolean;
  onToggleDark: () => void;
  onRefresh: () => void;
  loading: boolean;
  onOpenSidebar: () => void;
  completedAt?: string;
  ordersUpdated: Date | null;
  trackingUpdated: Date | null;
  ordersError: string | null;
  trackingError: string | null;
  now: number;
}

export function TopBar(props: TopBarProps) {
  const { pathname } = useLocation();
  const route = getRouteMeta(pathname);

  return (
    <header className="sticky top-0 z-20 flex min-h-[84px] items-center justify-between gap-3 rounded-t-[26px] px-3 pb-2 pt-4 sm:px-5 md:rounded-t-[32px] lg:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={props.onOpenSidebar}
          className="glass-pill flex h-11 w-11 shrink-0 items-center justify-center text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-text)] md:hidden"
          aria-label="فتح القائمة"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-[var(--color-text)] sm:text-[28px] sm:leading-9">{route.label}</h1>
          <p className="hidden truncate text-[13px] text-[var(--color-text-muted)] sm:block">{route.description}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button variant="ghost" size="sm" onClick={props.onOpenSearch} aria-label="بحث سريع (Ctrl+K)" title="بحث سريع (Ctrl+K)" className="glass-pill h-10 min-h-10 gap-2 px-3 backdrop-blur-md">
          <Search className="h-4 w-4" />
          <span className="hidden text-[var(--color-text-muted)] lg:inline">بحث</span>
          <kbd className="hidden rounded-md border border-[var(--color-border)] px-1.5 text-[10px] text-[var(--color-text-muted)] lg:inline">Ctrl K</kbd>
        </Button>

        <DataHealthIndicator
          completedAt={props.completedAt}
          ordersUpdated={props.ordersUpdated}
          trackingUpdated={props.trackingUpdated}
          ordersError={props.ordersError}
          trackingError={props.trackingError}
          now={props.now}
        />

        <Button
          variant="ghost"
          size="sm"
          onClick={props.onRefresh}
          disabled={props.loading}
          aria-label="تحديث البيانات"
          className="glass-pill h-10 min-h-10 px-3 backdrop-blur-md sm:px-4"
        >
          <RefreshCw className={classNames('h-4 w-4', props.loading && 'animate-spin')} />
          <span className="hidden sm:inline">تحديث</span>
        </Button>

        <Button variant="ghost" size="sm" onClick={props.onToggleDark} aria-label={props.dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'} className="glass-pill h-10 w-10 min-h-10 px-0 backdrop-blur-md">
          {props.dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
