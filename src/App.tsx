import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/shared/Sidebar';
import { TopBar } from '@/components/shared/TopBar';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Login } from '@/pages/Login';
import { useSheetData } from '@/hooks/useSheetData';
import { useTrackingData } from '@/hooks/useTrackingData';
import { useRemoteData } from '@/hooks/useRemoteData';
import { cachedSyncMetadata, readPublishedData } from '@/lib/sheetsApi';
import { clearLegacyTelegramSecrets } from '@/lib/telegramNotifier';
import { useAutoSnapshot } from '@/hooks/useAutoSnapshot';
import { checkSessionState, isAuthenticated, logout, optimisticSession } from '@/lib/auth';
import { classNames } from '@/lib/utils';
import { retryImport } from '@/lib/retryImport';

const Dashboard = lazy(() => retryImport(() => import('@/pages/Dashboard'), 'dashboard').then(module => ({ default: module.Dashboard })));
const ProductWorkspace = lazy(() => retryImport(() => import('@/pages/ProductWorkspace'), 'products').then(module => ({ default: module.ProductWorkspace })));
const Agents = lazy(() => retryImport(() => import('@/pages/Agents'), 'agents').then(module => ({ default: module.Agents })));
const Orders = lazy(() => retryImport(() => import('@/pages/Orders'), 'orders').then(module => ({ default: module.Orders })));
const Tracking = lazy(() => retryImport(() => import('@/pages/Tracking'), 'tracking').then(module => ({ default: module.Tracking })));
const RiskCenter = lazy(() => retryImport(() => import('@/pages/RiskCenter'), 'risk').then(module => ({ default: module.RiskCenter })));
const QuickSearch = lazy(() => retryImport(() => import('@/components/search/QuickSearch'), 'quick-search').then(module => ({ default: module.QuickSearch })));
const Returns = lazy(() => retryImport(() => import('@/pages/Returns'), 'returns').then(module => ({ default: module.Returns })));
const ShippingMap = lazy(() => retryImport(() => import('@/pages/ShippingMap'), 'shipping-map').then(module => ({ default: module.ShippingMap })));
const Reports = lazy(() => retryImport(() => import('@/pages/Reports'), 'reports').then(module => ({ default: module.Reports })));
const NotificationSettings = lazy(() => retryImport(() => import('@/features/analytics/NotificationSettings'), 'notifications').then(module => ({ default: module.NotificationSettings })));

function preloadNavigationPages() {
  return Promise.allSettled([
    import('@/pages/Dashboard'),
    import('@/pages/ProductWorkspace'),
    import('@/pages/Agents'),
    import('@/pages/Orders'),
    import('@/pages/Tracking'),
    import('@/pages/RiskCenter'),
    import('@/pages/Reports'),
    import('@/pages/Returns'),
    import('@/features/analytics/NotificationSettings'),
  ]);
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0 }); }, [pathname]);
  return null;
}

const fetchSyncMetadata = async () => { const data = await readPublishedData(); return [{ completedAt: data.completedAt, generation: data.generation }]; };

export default function App() {
  // A device that was signed in opens straight onto its saved data; the server check runs alongside
  // (the session round trip alone took ~5s from Algeria to the US region).
  const [authenticated, setAuthenticated] = useState(optimisticSession);
  const [checking, setChecking] = useState(() => !isAuthenticated());
  useEffect(() => {
    clearLegacyTelegramSecrets();
    void checkSessionState().then(state => {
      if (state !== 'unreachable') setAuthenticated(state === 'valid');
      else if (!isAuthenticated()) setAuthenticated(false);
      setChecking(false);
    });
  }, []);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(() => localStorage.getItem('dz-sidebar-collapsed') !== 'false');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('dz-dark');
    if (stored !== null) return stored === 'true';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    localStorage.setItem('dz-dark', String(dark));
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('dz-sidebar-collapsed', String(desktopSidebarCollapsed));
  }, [desktopSidebarCollapsed]);

  const handleLogout = () => {
    void logout().then(() => setAuthenticated(false)).catch(() => alert("تعذّر إنهاء الجلسة. أعد المحاولة."));
  };

  if (checking) return <div role="status" className="p-8 text-center">جاري التحقق من الجلسة...</div>;

  if (!authenticated) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login onLogin={() => setAuthenticated(true)} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return <AuthenticatedApp
    desktopSidebarCollapsed={desktopSidebarCollapsed}
    setDesktopSidebarCollapsed={setDesktopSidebarCollapsed}
    mobileSidebarOpen={mobileSidebarOpen}
    setMobileSidebarOpen={setMobileSidebarOpen}
    dark={dark}
    setDark={setDark}
    onLogout={handleLogout}
  />;
}

function AppReadyMark() {
  // Startup timing, readable with performance.getEntriesByType('mark').
  useEffect(() => { performance.mark('dz:app-visible'); }, []);
  return null;
}

function AuthenticatedApp({ desktopSidebarCollapsed, setDesktopSidebarCollapsed, mobileSidebarOpen, setMobileSidebarOpen, dark, setDark, onLogout }: {
  desktopSidebarCollapsed: boolean;
  setDesktopSidebarCollapsed: (v: boolean | ((prev: boolean) => boolean)) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (v: boolean) => void;
  dark: boolean;
  setDark: (v: boolean | ((prev: boolean) => boolean)) => void;
  onLogout: () => void;
}) {
  const { orders, loading, lastUpdated: ordersUpdated, refresh: refreshOrders, refreshing: ordersRefreshing, error: ordersError } = useSheetData();
  const { trackingOrders, trackingLoading, lastUpdated: trackingUpdated, refresh: refreshTracking, refreshing: trackingRefreshing, error: trackingError } = useTrackingData();
  const sync = useRemoteData(fetchSyncMetadata, cachedSyncMetadata);
  const [now, setNow] = useState(() => Date.now());
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const refresh = () => { void Promise.all([refreshOrders(), refreshTracking(), sync.refresh()]); };
  const unavailable = !ordersUpdated || !trackingUpdated;

  useAutoSnapshot(trackingOrders, !trackingError && !!trackingUpdated && now - trackingUpdated.getTime() < 120000);

  useEffect(() => {
    if (loading || trackingLoading) return;
    const preloadTimer = window.setTimeout(() => { void preloadNavigationPages(); }, 500);
    return () => window.clearTimeout(preloadTimer);
  }, [loading, trackingLoading]);

  if (loading || trackingLoading) {
    performance.mark('dz:skeleton');
    return <LoadingSkeleton />;
  }

  return (
    <BrowserRouter>
      <ScrollToTop />
      {searchOpen && <Suspense fallback={null}><QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} orders={orders} tracking={trackingOrders} /></Suspense>}
      <div dir="rtl" className="flex min-h-dvh">
        <Sidebar
          desktopCollapsed={desktopSidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onToggleDesktop={() => setDesktopSidebarCollapsed(value => !value)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onLogout={onLogout}
        />
        <div
          className={classNames(
            'glass-panel m-2 flex min-h-[calc(100dvh-1rem)] min-w-0 flex-1 flex-col overflow-x-clip rounded-[26px] transition-[margin] duration-300 sm:m-3 md:my-4 md:ml-4 md:min-h-[calc(100dvh-2rem)] md:rounded-[32px]',
            desktopSidebarCollapsed ? 'md:mr-[92px]' : 'md:mr-[272px]',
          )}
        >
          <AppReadyMark />
          <TopBar
            onOpenSearch={() => setSearchOpen(true)}
            dark={dark}
            onToggleDark={() => setDark(d => !d)}
            onRefresh={refresh}
            loading={ordersRefreshing || trackingRefreshing}
            onOpenSidebar={() => setMobileSidebarOpen(true)}
            completedAt={sync.data[0]?.completedAt}
            ordersUpdated={ordersUpdated}
            trackingUpdated={trackingUpdated}
            ordersError={ordersError}
            trackingError={trackingError}
            now={now}
          />
          <main className="page-enter flex-1 overflow-x-hidden px-3 pb-6 pt-2 sm:px-5 lg:px-7">
            {(ordersError || trackingError) && (
              <div role="alert" className="mb-5 rounded-[20px] border border-[var(--color-danger)]/35 bg-[var(--color-danger)]/12 p-4 text-[var(--color-text)] backdrop-blur-md">
                <p className="font-semibold">تعذّر تحديث {ordersError && trackingError ? 'الطلبات والتتبع' : ordersError ? 'الطلبات' : 'التتبع'}.</p>
                <p>{unavailable ? 'البيانات غير متاحة بعد. أعد المحاولة من زر التحديث.' : 'نعرض آخر بيانات مقروءة بنجاح؛ قد تكون قديمة.'}</p>
              </div>
            )}
            {sync.data[0]?.generation === 'demo-synthetic' && <p role="status" className="glass-pill mb-4 inline-flex items-center gap-2 px-4 py-2 text-sm text-[var(--color-text)]"><span className="h-2 w-2 rounded-full bg-[var(--color-warning)]" aria-hidden="true" /><span>نسخة اختبار — بيانات اصطناعية وليست طلبات المتجر</span></p>}
            {!unavailable && <Suspense fallback={<p role="status">جاري فتح الصفحة...</p>}><Routes>
              <Route path="/" element={<ProtectedRoute><Dashboard orders={orders} trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/products" element={<ProtectedRoute><ProductWorkspace trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/agents" element={<ProtectedRoute><Agents orders={orders} trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/orders" element={<ProtectedRoute><Orders orders={orders} /></ProtectedRoute>} />
              <Route path="/tracking" element={<ProtectedRoute><Tracking trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/risk" element={<ProtectedRoute><RiskCenter trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/map" element={<ProtectedRoute><ShippingMap trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/returns" element={<ProtectedRoute><Returns trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute><Reports trackingOrders={trackingOrders} /></ProtectedRoute>} />
              <Route path="/monthly-report" element={<Navigate to="/reports?view=monthly" replace />} />
              <Route path="/yearly-report" element={<Navigate to="/reports?view=yearly" replace />} />
              <Route path="/daily-trends" element={<Navigate to="/reports?view=daily" replace />} />
              <Route path="/product-analysis" element={<Navigate to="/products?view=analysis" replace />} />
              <Route path="/risk-dashboard" element={<Navigate to="/risk" replace />} />
              <Route path="/notifications" element={<ProtectedRoute><NotificationSettings /></ProtectedRoute>} />
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes></Suspense>}
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}

function LoadingSkeleton() {
  const block = 'skeleton rounded-[22px]';
  return (
    <div dir="rtl" className="flex min-h-dvh" role="status" aria-live="polite">
      <span className="sr-only">جاري تحميل البيانات...</span>
      <div aria-hidden="true" className="glass-panel fixed right-4 top-1/2 hidden h-[420px] w-[60px] -translate-y-1/2 rounded-full md:block" />
      <div aria-hidden="true" className="glass-panel m-2 flex min-h-[calc(100dvh-1rem)] flex-1 flex-col gap-5 rounded-[26px] p-5 sm:m-3 md:my-4 md:ml-4 md:mr-[92px] md:rounded-[32px] lg:p-7">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2"><div className="skeleton h-7 w-40 rounded-full" /><div className="skeleton h-3 w-56 rounded-full" /></div>
          <div className="flex gap-2"><div className="skeleton h-10 w-24 rounded-full" /><div className="skeleton h-10 w-10 rounded-full" /></div>
        </div>
        <div className={`${block} h-20`} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className={`${block} h-24`} />)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><div className={`${block} h-56`} /><div className={`${block} h-56`} /></div>
        <p className="text-center text-xs text-[var(--color-text-muted)]">جاري تحميل البيانات...</p>
      </div>
    </div>
  );
}
