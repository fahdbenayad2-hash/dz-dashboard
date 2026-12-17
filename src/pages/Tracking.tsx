import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUrlState } from '@/hooks/useUrlState';
import { OrderItems } from '@/components/shared/OrderItems';
import type { TrackingOrder } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { getTrackingMetrics } from '@/lib/dashboardMetrics';
import { Truck, CheckCircle, XCircle, Clock, HelpCircle, Layers, Wallet } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';

const categoryConfig: Record<string, { label: string; variant: 'success' | 'danger' | 'warning' | 'default' | 'outline'; icon: typeof Truck }> = {
  delivered: { label: 'تم التوصيل', variant: 'success', icon: CheckCircle },
  returned: { label: 'مرتجع', variant: 'danger', icon: XCircle },
  transit: { label: 'قيد التوصيل', variant: 'warning', icon: Clock },
  delivery: { label: 'جاري التوزيع', variant: 'default', icon: Truck },
  others: { label: 'أخرى', variant: 'outline', icon: HelpCircle },
};

export function Tracking({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [search, setSearch] = useUrlState('q');
  const [params, setParams] = useSearchParams();
  const [rawStatus, setCategoryFilter] = useUrlState('status', 'all');
  const categoryFilter = rawStatus in categoryConfig ? rawStatus : 'all';
  const [page, setPage] = useState(0);
  const openId = params.get('order');
  const [picked, setPicked] = useState<TrackingOrder | null>(null);
  const selected = picked ?? (openId ? trackingOrders.find(t => t.orderId === openId) ?? null : null);
  const setSelected = (order: TrackingOrder | null) => {
    setPicked(order);
    if (!order && openId) setParams(previous => { const next = new URLSearchParams(previous); next.delete('order'); return next; }, { replace: true });
  };
  const perPage = 25;

  const stats = useMemo(() => getTrackingMetrics(trackingOrders), [trackingOrders]);

  const filtered = useMemo(() => {
    let list = [...trackingOrders];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(t =>
        t.customer.toLowerCase().includes(q) ||
        t.wilaya.toLowerCase().includes(q) ||
        t.product.toLowerCase().includes(q) ||
        t.orderId.toLowerCase().includes(q)
      );
    }
    if (categoryFilter !== 'all') {
      list = list.filter(t => t.statusCategory === categoryFilter);
    }
    return list.sort((a, b) => {
      const aTime = a.date ? a.date.getTime() : 0;
      const bTime = b.date ? b.date.getTime() : 0;
      return bTime - aTime;
    });
  }, [trackingOrders, search, categoryFilter]);

  const paged = filtered.slice(page * perPage, (page + 1) * perPage);
  const totalPages = Math.ceil(filtered.length / perPage);

  const tiles: { key: string; label: string; value: string; tone: string; icon: typeof Truck; note?: string }[] = [
    { key: 'all', label: 'الإجمالي', value: formatNumber(stats.total), tone: 'var(--color-text)', icon: Layers },
    { key: 'delivered', label: 'تم التوصيل', value: formatNumber(stats.delivered), tone: 'var(--color-success)', icon: CheckCircle },
    { key: 'returned', label: 'مرتجع', value: formatNumber(stats.returned), tone: 'var(--color-danger)', icon: XCircle },
    { key: 'transit', label: 'قيد التوصيل', value: formatNumber(stats.inTransit), tone: 'var(--color-warning)', icon: Clock },
    { key: 'delivery', label: 'جاري التوزيع', value: formatNumber(stats.inDelivery), tone: 'var(--color-primary)', icon: Truck },
    { key: 'others', label: 'غير مصنّف', value: formatNumber(stats.others), tone: 'var(--color-warning)', icon: HelpCircle, note: `${stats.total > 0 ? (stats.others / stats.total * 100).toFixed(1) : '0.0'}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {tiles.map(tile => {
          const Icon = tile.icon;
          const active = categoryFilter === tile.key;
          return (
            <button
              key={tile.key}
              type="button"
              aria-pressed={active}
              onClick={() => { setCategoryFilter(tile.key); setPage(0); }}
              className={`surface-card flex items-center gap-3 rounded-[22px] border p-4 text-start transition-colors hover:bg-[var(--color-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${active ? 'border-[var(--color-text)]/40 ring-1 ring-[var(--color-text)]/20' : 'border-[var(--color-border)]'}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-[var(--color-border)]" style={{ color: tile.tone, background: `color-mix(in srgb, ${tile.tone} 14%, transparent)` }}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs text-[var(--color-text-muted)]">{tile.label}</span>
                <span className="block text-lg font-bold tabular-nums" style={{ color: tile.tone }}>{tile.value}</span>
                {tile.note && <span className="block text-[11px] text-[var(--color-text-muted)]">{tile.note}</span>}
              </span>
            </button>
          );
        })}
        <div className="surface-card col-span-2 flex items-center gap-3 rounded-[22px] border border-[var(--color-border)] p-4 md:col-span-1">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)] ring-1 ring-[var(--color-border)]"><Wallet className="h-4 w-4" /></span>
          <span className="min-w-0">
            <span className="block truncate text-xs text-[var(--color-text-muted)]">صافي الإيراد</span>
            <span className="block text-lg font-bold tabular-nums text-[var(--color-success)]">{formatCurrency(stats.netRevenue)}</span>
          </span>
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle>سجل التتبع ({formatNumber(filtered.length)})</CardTitle>
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <Input
                placeholder="بحث..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(0); }}
                className="w-full sm:w-56"
              />
              <Select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(0); }}>
                <option value="all">جميع الحالات</option>
                <option value="delivered">تم التوصيل</option>
                <option value="returned">مرتجع</option>
                <option value="transit">قيد التوصيل</option>
                <option value="delivery">جاري التوزيع</option>
                <option value="others">غير مصنّف / أخرى</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>رقم الطلب</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>الوكيل</TableHead>
                  <TableHead>العميل</TableHead>
                  <TableHead>الولاية</TableHead>
                  <TableHead>حالة التتبع</TableHead>
                  <TableHead>المنتج</TableHead>
                  <TableHead>الإجمالي</TableHead>
                  <TableHead>الشحن</TableHead>
                  <TableHead>السائق</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.map(t => {
                  const cfg = categoryConfig[t.statusCategory] || categoryConfig.others;
                  const Icon = cfg.icon;
                  return (
                    <TableRow
                      key={t.orderId}
                      tabIndex={0}
                      className="cursor-pointer"
                      onClick={() => setSelected(t)}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(t); } }}
                    >
                      <TableCell className="font-medium tabular-nums">{t.orderId}</TableCell>
                      <TableCell className="tabular-nums">{t.date ? t.date.toLocaleDateString('ar-DZ') : '-'}</TableCell>
                      <TableCell>{t.agent}</TableCell>
                      <TableCell>{t.customer}</TableCell>
                      <TableCell>{t.wilaya}</TableCell>
                      <TableCell>
                        <span className="inline-flex flex-col items-start gap-1">
                          <Badge variant={cfg.variant}>
                            <Icon className="h-3 w-3 ml-1" />
                            {cfg.label}
                          </Badge>
                          <span className="max-w-48 truncate text-[11px] text-[var(--color-text-muted)]" title={t.trackingStatus}>
                            {t.trackingStatus || 'بدون حالة خام'}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell><OrderItems {...t} /></TableCell>
                      <TableCell className="tabular-nums">{formatCurrency(t.total)}</TableCell>
                      <TableCell className="tabular-nums">{formatCurrency(t.delivery)}</TableCell>
                      <TableCell>{t.driver || '-'}</TableCell>
                    </TableRow>
                  );
                })}
                {paged.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-[var(--color-text-muted)] py-8">
                      لا توجد بيانات تتبع
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-[var(--color-border)]">
              <span className="text-sm text-[var(--color-text-muted)]">
                الصفحة {page + 1} من {totalPages}
              </span>
              <div className="flex gap-2">
                <button className="glass-pill px-4 py-1.5 text-sm font-semibold hover:bg-[var(--color-hover)] disabled:opacity-40" disabled={page === 0} onClick={() => setPage(p => p - 1)}>السابق</button>
                <button className="glass-pill px-4 py-1.5 text-sm font-semibold hover:bg-[var(--color-hover)] disabled:opacity-40" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>التالي</button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog open={!!selected} onClose={() => setSelected(null)} title={selected ? `الطلب ${selected.orderId}` : ''}>
        {selected && <TrackingDetails order={selected} history={trackingOrders} />}
      </Dialog>
    </div>
  );
}

function TrackingDetails({ order, history }: { order: TrackingOrder; history: TrackingOrder[] }) {
  const cfg = categoryConfig[order.statusCategory] || categoryConfig.others;
  const Icon = cfg.icon;
  const name = order.customer.trim();
  const others = name ? history.filter(t => t.orderId !== order.orderId && t.customer.trim() === name) : [];
  const returned = others.filter(t => t.statusCategory === 'returned').length;
  const delivered = others.filter(t => t.statusCategory === 'delivered').length;
  const rows: [string, string][] = [
    ['التاريخ', order.date ? order.date.toLocaleDateString('ar-DZ') : '-'],
    ['العميل', order.customer || '-'],
    ['الولاية', order.wilaya || '-'],
    ['الوكيل', order.agent || '-'],
    ['السائق', order.driver || '-'],
    ['الإجمالي', formatCurrency(order.total)],
    ['الشحن', formatCurrency(order.delivery)],
  ];
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={cfg.variant}><Icon className="ml-1 h-3 w-3" />{cfg.label}</Badge>
        <span className="text-[var(--color-text-muted)]">{order.trackingStatus || 'بدون حالة خام'}</span>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-soft)] p-3">
            <dt className="text-[11px] text-[var(--color-text-muted)]">{label}</dt>
            <dd className="mt-0.5 truncate font-semibold tabular-nums" title={value}>{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-1 text-xs font-semibold text-[var(--color-text-muted)]">المنتجات</p>
        <OrderItems {...order} />
      </div>
      {name && (
        <div className="rounded-[16px] border border-[var(--color-border)] bg-[var(--color-soft)] p-3">
          <p className="font-semibold">طلبات أخرى بنفس اسم العميل: {formatNumber(others.length)}</p>
          {others.length > 0 && <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            تم التوصيل {formatNumber(delivered)} · مرتجع <span className={returned ? 'font-bold text-[var(--color-danger)]' : ''}>{formatNumber(returned)}</span>
          </p>}
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">المطابقة بالاسم فقط، وقد يتشابه اسم عميلين.</p>
        </div>
      )}
    </div>
  );
}
