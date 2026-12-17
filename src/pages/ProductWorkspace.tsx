import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TrackingOrder } from '@/types';
import { retryImport } from '@/lib/retryImport';

const Products = lazy(() => retryImport(() => import('./Products'), 'product-performance').then(module => ({ default: module.Products })));
const ProductAnalysis = lazy(() => retryImport(() => import('./ProductAnalysis'), 'product-analysis').then(module => ({ default: module.ProductAnalysis })));

export function ProductWorkspace({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'analysis' ? 'analysis' : 'products';
  return <div className="space-y-4">
    <div className="glass-pill flex w-fit gap-1 p-1 backdrop-blur-md">
      <button aria-pressed={view === 'products'} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${view === 'products' ? 'bg-[var(--color-text)] text-[var(--color-bg)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`} onClick={() => setParams({})}>الأداء والتسعير</button>
      <button aria-pressed={view === 'analysis'} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${view === 'analysis' ? 'bg-[var(--color-text)] text-[var(--color-bg)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`} onClick={() => setParams({ view: 'analysis' })}>التحليل المالي</button>
    </div>
    <Suspense fallback={<p role="status">جاري فتح التحليل...</p>}>
      {view === 'analysis' ? <ProductAnalysis trackingOrders={trackingOrders} /> : <Products trackingOrders={trackingOrders} />}
    </Suspense>
  </div>;
}
