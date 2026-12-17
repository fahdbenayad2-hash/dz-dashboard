import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TrackingOrder } from '@/types';
import { retryImport } from '@/lib/retryImport';

const DailyTrends = lazy(() => retryImport(() => import('@/features/analytics/DailyTrends'), 'daily-report').then(module => ({ default: module.DailyTrends })));
const MonthlyReport = lazy(() => retryImport(() => import('./MonthlyReport'), 'monthly-report').then(module => ({ default: module.MonthlyReport })));
const YearlyReport = lazy(() => retryImport(() => import('./YearlyReport'), 'yearly-report').then(module => ({ default: module.YearlyReport })));
type View = 'daily' | 'monthly' | 'yearly';

export function Reports({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const view: View = requested === 'daily' || requested === 'yearly' ? requested : 'monthly';
  const tabs: { value: View; label: string }[] = [{ value: 'daily', label: 'يومي' }, { value: 'monthly', label: 'شهري' }, { value: 'yearly', label: 'سنوي' }];
  return <div className="space-y-4">
    <div className="glass-pill flex w-fit gap-1 p-1 backdrop-blur-md">
      {tabs.map(tab => <button key={tab.value} aria-pressed={view === tab.value} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${view === tab.value ? 'bg-[var(--color-text)] text-[var(--color-bg)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`} onClick={() => setParams({ view: tab.value })}>{tab.label}</button>)}
    </div>
    <Suspense fallback={<p role="status">جاري فتح التقرير...</p>}>
      {view === 'daily' ? <DailyTrends trackingOrders={trackingOrders} /> : view === 'yearly' ? <YearlyReport trackingOrders={trackingOrders} /> : <MonthlyReport trackingOrders={trackingOrders} />}
    </Suspense>
  </div>;
}
