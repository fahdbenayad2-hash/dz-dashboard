import { useMemo } from 'react';
import { PackageX, Percent, Wallet, Truck } from 'lucide-react';
import type { TrackingOrder } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart } from '@/components/charts/BarChart';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { filterByPeriod } from '@/lib/dashboardMetrics';
import { buildReturnsAnalysis, MIN_SAMPLE, type ReturnRow } from '@/lib/returnsAnalysis';
import { useUrlState } from '@/hooks/useUrlState';

const periods = [
  { days: 30, label: '30 يوماً' },
  { days: 90, label: '90 يوماً' },
  { days: 365, label: 'سنة' },
  { days: 0, label: 'الكل' },
] as const;

const dimensions = [
  { key: 'byWilaya', label: 'الولايات' },
  { key: 'byProduct', label: 'المنتجات' },
  { key: 'byAgent', label: 'الوكلاء' },
  { key: 'byDriver', label: 'السائقون' },
] as const;

type DimensionKey = typeof dimensions[number]['key'];

export function Returns({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [rawDays, setRawDays] = useUrlState('days', '30');
  const [rawDimension, setRawDimension] = useUrlState('by', 'byWilaya');
  const days = periods.some(p => String(p.days) === rawDays) ? Number(rawDays) : 30;
  const dimension: DimensionKey = dimensions.some(d => d.key === rawDimension) ? rawDimension as DimensionKey : 'byWilaya';
  const setDays = (value: number) => setRawDays(String(value));
  const setDimension = (value: DimensionKey) => setRawDimension(value);

  const analysis = useMemo(() => {
    if (!days) return buildReturnsAnalysis(trackingOrders);
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    from.setHours(0, 0, 0, 0);
    return buildReturnsAnalysis(filterByPeriod(trackingOrders, from, to));
  }, [trackingOrders, days]);

  const rows = analysis[dimension];
  const worst = rows.filter(r => r.settled >= MIN_SAMPLE).sort((a, b) => b.rate - a.rate).slice(0, 10);
  const label = dimensions.find(d => d.key === dimension)!.label;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillGroup label="الفترة" options={periods.map(p => ({ key: String(p.days), label: p.label }))} value={String(days)} onChange={v => setDays(Number(v))} />
        <p className="text-xs text-[var(--color-text-muted)]">النسبة = المرتجع ÷ (المسلَّم + المرتجع). الطلبات قيد التوصيل غير محسوبة.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={PackageX} tone="var(--color-danger)" label="المرتجعات" value={formatNumber(analysis.returned)} hint={`من ${formatNumber(analysis.settled)} طلب محسوم`} />
        <Stat icon={Percent} tone="var(--color-danger)" label="نسبة الإرجاع" value={`${analysis.rate.toFixed(1)}%`} />
        <Stat icon={Wallet} tone="var(--color-warning)" label="قيمة الطلبات المرتجعة" value={formatCurrency(analysis.returnedValue)} />
        <Stat icon={Truck} tone="var(--color-warning)" label="الشحن المسجّل على المرتجعات" value={formatCurrency(analysis.returnedShipping)} hint="كما هو في عمود الشحن، وليس فاتورة الناقل" />
      </div>

      <PillGroup label="التقسيم" options={dimensions.map(d => ({ key: d.key, label: d.label }))} value={dimension} onChange={v => setDimension(v as DimensionKey)} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle>أعلى نسب الإرجاع — {label}</CardTitle>
            <p className="text-xs text-[var(--color-text-muted)]">فقط ما لديه {MIN_SAMPLE} طلبات محسومة أو أكثر</p>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {worst.length ? (
                <BarChart horizontal labels={worst.map(r => r.name)} values={worst.map(r => Number(r.rate.toFixed(1)))} color="#f87171" />
              ) : <p className="flex h-full items-center justify-center text-sm text-[var(--color-text-muted)]">لا توجد عينة كافية في هذه الفترة</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{label} ({formatNumber(rows.length)})</CardTitle></CardHeader>
          <CardContent>
            <div className="max-h-[26rem] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{label}</TableHead>
                    <TableHead>محسوم</TableHead>
                    <TableHead>مرتجع</TableHead>
                    <TableHead className="min-w-40">النسبة</TableHead>
                    <TableHead>قيمة المرتجع</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(row => <ReturnTableRow key={row.name} row={row} overall={analysis.rate} />)}
                  {!rows.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-[var(--color-text-muted)]">لا توجد طلبات محسومة في هذه الفترة</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ReturnTableRow({ row, overall }: { row: ReturnRow; overall: number }) {
  const small = row.settled < MIN_SAMPLE;
  const high = !small && row.rate > overall * 1.25 && row.rate > 0;
  return (
    <TableRow>
      <TableCell className="max-w-56 truncate font-medium" title={row.name}>{row.name}</TableCell>
      <TableCell className="tabular-nums">{formatNumber(row.settled)}</TableCell>
      <TableCell className="tabular-nums text-[var(--color-danger)]">{formatNumber(row.returned)}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--color-soft)]">
            <div className="h-full rounded-full" style={{ width: `${Math.min(row.rate, 100)}%`, background: high ? 'var(--color-danger)' : 'var(--color-text-muted)' }} />
          </div>
          <span className={`tabular-nums ${high ? 'font-bold text-[var(--color-danger)]' : ''}`}>{row.rate.toFixed(1)}%</span>
          {small && <span className="rounded-full bg-[var(--color-soft)] px-2 py-0.5 text-[10px] text-[var(--color-text-muted)]">عينة صغيرة</span>}
        </div>
      </TableCell>
      <TableCell className="tabular-nums">{formatCurrency(row.returnedValue)}</TableCell>
    </TableRow>
  );
}

function Stat({ icon: Icon, tone, label, value, hint }: { icon: typeof PackageX; tone: string; label: string; value: string; hint?: string }) {
  return (
    <Card>
      {/* Phones: icon above the text so labels and amounts get the full tile width. */}
      <CardContent className="flex flex-col items-start gap-2 p-0 sm:flex-row sm:items-center sm:gap-3">
        <span className="flex h-10 w-10 shrink-0 sm:h-11 sm:w-11 items-center justify-center rounded-full ring-1 ring-[var(--color-border)]" style={{ color: tone, background: `color-mix(in srgb, ${tone} 14%, transparent)` }}><Icon className="h-5 w-5" /></span>
        <span className="min-w-0">
          <span className="block text-xs leading-snug text-[var(--color-text-muted)]">{label}</span>
          <span className="block whitespace-nowrap text-lg font-bold leading-tight tabular-nums sm:text-xl">{value}</span>
          {hint && <span className="block text-[11px] leading-snug text-[var(--color-text-muted)]">{hint}</span>}
        </span>
      </CardContent>
    </Card>
  );
}

function PillGroup({ label, options, value, onChange }: { label: string; options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  return (
    <div role="group" aria-label={label} className="glass-pill flex w-fit flex-wrap gap-1 p-1 backdrop-blur-md">
      {options.map(option => (
        <button key={option.key} type="button" aria-pressed={value === option.key} onClick={() => onChange(option.key)}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${value === option.key ? 'bg-[var(--color-text)] text-[var(--color-bg)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
