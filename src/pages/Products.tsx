import { useState, useMemo } from 'react';
import type { TrackingOrder } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip } from '@/components/ui/tooltip';
import { RiskMeter } from '@/components/shared/RiskMeter';
import { usePricing } from '@/hooks/usePricing';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { Copy, RotateCcw, Trophy } from 'lucide-react';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { getProductPerformance, isValidDate } from '@/lib/dashboardMetrics';
import { useUrlState } from '@/hooks/useUrlState';
import { SuggestInput } from '@/components/ui/suggest-input';
import { matchesText } from '@/lib/suggest';
import { Dialog } from '@/components/ui/dialog';
import { estimateProfit, useProductCosts, type ProductCost } from '@/lib/productCosts';

function toInputDate(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function useProductData(tracking: TrackingOrder[], from: Date, to: Date) {
  return useMemo(() => {
    const periodTracking = tracking.filter(t => isValidDate(t.date) && t.date! >= from && t.date! <= to);
    return getProductPerformance(periodTracking);
  }, [tracking, from, to]);
}

export function Products({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [activeTab, setActiveTab] = useState<'sold' | 'pricing'>('sold');
  const [defaultFrom] = useState(() => { const d = new Date(); d.setDate(1); return toInputDate(d); });
  const [defaultTo] = useState(() => toInputDate(new Date()));
  const [dateFrom, setDateFrom] = useUrlState('from', defaultFrom);
  const [dateTo, setDateTo] = useUrlState('to', defaultTo);
  const from = useMemo(() => new Date(dateFrom + 'T00:00:00+01:00'), [dateFrom]);
  const to = useMemo(() => new Date(dateTo + 'T23:59:59.999+01:00'), [dateTo]);
  const { products, top, totalOrders, deliveredRevenue } = useProductData(trackingOrders, from, to);
  const [search, setSearch] = useUrlState('q');
  const [page, setPage] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const { costs, setCost } = useProductCosts();
  const [editing, setEditing] = useState<string | null>(null);
  const profitSummary = useMemo(() => {
    let profit = 0, covered = 0;
    for (const p of products) {
      const estimate = estimateProfit(p, costs[p.name]);
      if (estimate) { profit += estimate.profit; covered++; }
    }
    return { profit, covered, missing: products.length - covered };
  }, [products, costs]);

  const {
    inputs, result, riskDetail, updateInput, resetInputs,
  } = usePricing();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.recommendedPrice.toLocaleString('ar-DZ'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const filtered = useMemo(() => {
    if (!search) return products;
    return products.filter(p => matchesText(p.name, search));
  }, [products, search]);
  const productNames = useMemo(() => products.map(p => p.name), [products]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / 25));
  const currentPage = Math.min(page, totalPages - 1);
  const visibleProducts = filtered.slice(currentPage * 25, (currentPage + 1) * 25);

  return (
    <div className="space-y-4">
      <p className="text-xs leading-6 text-[var(--color-text-muted)]">كل منتج داخل السلة محسوب باسمه وكمّيته. عدد الطلبات فريد في الإجمالي؛ قد يظهر الطلب في عدة منتجات. إيراد كل منتج يشمل حصته النسبية من شحن السلة وأي تعديل على مبلغها. الرمز ≥ يعني أن سلة واحدة على الأقل ينقصها سعر سطر، لذلك الرقم حد أدنى موثوق وليس إجمالياً مخمناً.</p>
      {/* Tabs */}
      <div className="flex items-center gap-1 glass-pill p-1 w-fit">
        <button
          onClick={() => setActiveTab('sold')}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
            activeTab === 'sold'
              ? 'bg-[var(--color-text)] text-[var(--color-bg)] shadow-sm'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          المنتجات المُباعة
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
            activeTab === 'pricing'
              ? 'bg-[var(--color-text)] text-[var(--color-bg)] shadow-sm'
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          حاسبة التسعير
        </button>
      </div>

      {activeTab === 'sold' && (
        <>
          {/* Top Product + Period Filter */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="text-sm text-[var(--color-text-muted)]">من</label>
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="w-40" />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm text-[var(--color-text-muted)]">إلى</label>
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="w-40" />
              </div>
              <Button variant="outline" size="sm" onClick={() => {
                const d = new Date(); d.setDate(1); setDateFrom(toInputDate(d)); setDateTo(toInputDate(new Date()));
              }}>هذا الشهر</Button>
              <Button variant="outline" size="sm" onClick={() => {
                const d = new Date(); const w = new Date(); w.setDate(d.getDate() - 7);
                setDateFrom(toInputDate(w)); setDateTo(toInputDate(d));
              }}>آخر 7 أيام</Button>
            </div>
          </div>

          {top && (
            <Card>
              <CardContent className="py-4">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-8 w-8 text-[var(--color-warning)]" />
                    <div>
                      <p className="text-sm text-[var(--color-text-muted)]">المنتج الأكثر مبيعاً في الفترة</p>
                      <p className="text-lg font-bold">{top.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p className="text-sm text-[var(--color-text-muted)]">الطلبات</p>
                      <p className="text-xl font-bold">{top.orders}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-[var(--color-text-muted)]">تم التوصيل</p>
                      <p className="text-xl font-bold text-[var(--color-success)]">{top.delivered}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-[var(--color-text-muted)]">الإيراد</p>
                      <p className="text-xl font-bold">{top.revenueComplete ? '' : '≥ '}{formatCurrency(top.revenue)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-[var(--color-text-muted)]">معدل التوصيل</p>
                      <p className="text-xl font-bold">{top.deliveryRate.toFixed(1)}%</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle>المنتجات المُباعة ({filtered.length})</CardTitle>
                <div className="flex items-center gap-4 text-sm text-[var(--color-text-muted)]">
                  <span>إجمالي الطلبات: <strong>{totalOrders}</strong></span>
                  <span>إيراد المسلّم: <strong>{formatCurrency(deliveredRevenue)}</strong></span>
                  {profitSummary.covered > 0 && <span>الربح التقديري ({profitSummary.covered} منتج): <strong className={profitSummary.profit >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}>{formatCurrency(profitSummary.profit)}</strong></span>}
                  {profitSummary.missing > 0 && <span>بدون تكلفة: <strong>{profitSummary.missing}</strong></span>}
                </div>
                <SuggestInput
                  placeholder="بحث عن منتج..."
                  value={search}
                  options={productNames}
                  onChange={value => { setSearch(value); setPage(0); }}
                  className="w-full sm:w-72"
                />
              </div>
            </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المنتج</TableHead>
                    <TableHead>عدد الطلبات</TableHead>
                    <TableHead>القطع / المسلّمة</TableHead>
                    <TableHead>تم التوصيل</TableHead>
                    <TableHead>مرتجع</TableHead>
                    <TableHead>التوصيل من المحسوم</TableHead>
                    <TableHead>الإيراد الإجمالي</TableHead>
                    <TableHead>متوسط قيمة الطلب</TableHead>
                    <TableHead>التكلفة</TableHead>
                    <TableHead>الربح التقديري</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleProducts.map(p => {
                    const badgeVariant = p.deliveryRate >= 65 ? 'success' : p.deliveryRate >= 50 ? 'warning' as const : 'danger' as const;
                    return (
                      <TableRow
                        key={p.name}
                        className="cursor-pointer hover:bg-[var(--color-hover)]"
                        onClick={() => { setSelectedProduct(p.name); setActiveTab('pricing'); }}
                      >
                        <TableCell className="font-medium max-w-48 truncate">{p.name}</TableCell>
                        <TableCell className="tabular-nums">{p.orders}</TableCell>
                        <TableCell>{p.units ?? 'غير متاح'} / {p.deliveredUnits ?? 'غير متاح'}</TableCell>
                        <TableCell className="tabular-nums text-[var(--color-success)]">{p.delivered}</TableCell>
                        <TableCell className="tabular-nums text-[var(--color-danger)]">{p.returned}</TableCell>
                        <TableCell>
                          <Badge variant={badgeVariant}>{p.deliveryRate.toFixed(1)}%</Badge>
                        </TableCell>
                        <TableCell className="tabular-nums font-medium">{p.revenueComplete ? '' : '≥ '}{formatCurrency(p.revenue)}</TableCell>
                        <TableCell className="tabular-nums">{formatCurrency(p.avgValue)}</TableCell>
                        <TableCell>
                          <button type="button" onClick={event => { event.stopPropagation(); setEditing(p.name); }} className="glass-pill whitespace-nowrap px-3 py-1 text-xs font-semibold hover:bg-[var(--color-hover)]">
                            {costs[p.name] ? `${formatCurrency(costs[p.name].unitCost)} / قطعة` : 'إضافة تكلفة'}
                          </button>
                        </TableCell>
                        <TableCell className="tabular-nums"><ProfitCell estimate={estimateProfit(p, costs[p.name])} /></TableCell>
                      </TableRow>
                    );
                  })}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={10} className="text-center text-[var(--color-text-muted)] py-8">لا توجد منتجات</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex items-center justify-between"><span className="text-xs">{currentPage + 1} / {totalPages}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>السابق</Button><Button size="sm" variant="outline" disabled={currentPage + 1 >= totalPages} onClick={() => setPage(currentPage + 1)}>التالي</Button></div></div>
          </CardContent>
        </Card>
        <Dialog open={!!editing} onClose={() => setEditing(null)} title="تكلفة المنتج">
          {editing && <CostForm name={editing} initial={costs[editing]} onSave={cost => { setCost(editing, cost); setEditing(null); }} />}
        </Dialog>
      </>
      )}

      {activeTab === 'pricing' && (
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-[30%] shrink-0 space-y-3">
            <Card>
              <CardHeader><CardTitle>المنتجات</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {products.map(p => (
                  <button
                    key={p.name}
                    onClick={() => setSelectedProduct(p.name)}
                    className={`w-full text-right rounded-lg p-3 text-sm transition-colors border ${
                      selectedProduct === p.name
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5'
                        : 'border-transparent hover:bg-[var(--color-hover)]'
                    }`}
                  >
                    <p className="font-medium text-[var(--color-text)] break-words">{p.name}</p>
                    <div className="flex justify-between mt-1 text-xs text-[var(--color-text-muted)]">
                      <span>{p.orders} طلب</span>
                      <span>{p.revenueComplete ? '' : '≥ '}{formatCurrency(p.revenue)}</span>
                    </div>
                  </button>
                ))}
                {products.length === 0 && (
                  <p className="text-sm text-[var(--color-text-muted)] text-center py-8">لا توجد منتجات</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="w-full lg:w-[40%] shrink-0">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>المدخلات</CardTitle>
                <Button variant="ghost" size="sm" onClick={resetInputs}>
                  <RotateCcw className="h-4 w-4" />
                  إعادة تعيين
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">تكاليف المنتج</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">سعر المتر</label>
                      <Input type="number" value={inputs.fabricPricePerMeter} onChange={e => updateInput('fabricPricePerMeter', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">عدد الأمتار</label>
                      <Input type="number" step="0.1" value={inputs.fabricMeters} onChange={e => updateInput('fabricMeters', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">تكلفة الخياطة</label>
                      <Input type="number" value={inputs.sewingCost} onChange={e => updateInput('sewingCost', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">الإكسسوارات</label>
                      <Input type="number" value={inputs.accessoriesCost} onChange={e => updateInput('accessoriesCost', Number(e.target.value))} />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">تكاليف نوست (Logistics)</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">التخزين</label>
                      <Input type="number" value={inputs.storageCost} onChange={e => updateInput('storageCost', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">التغليف</label>
                      <Input type="number" value={inputs.packagingCost} onChange={e => updateInput('packagingCost', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">رسوم الشحن</label>
                      <Input type="number" value={inputs.shippingFee} onChange={e => updateInput('shippingFee', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">تكلفة المرتجع</label>
                      <Input type="number" value={inputs.returnCost} onChange={e => updateInput('returnCost', Number(e.target.value))} />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">رسوم COD</p>
                  <div className="flex gap-3 items-end">
                    <div className="flex-1 min-w-0">
                      <label className="text-xs text-[var(--color-text-muted)]">النوع</label>
                      <Select value={inputs.codType} onChange={e => updateInput('codType', e.target.value as 'percentage' | 'fixed')}>
                        <option value="percentage">نسبة %</option>
                        <option value="fixed">مبلغ ثابت</option>
                      </Select>
                    </div>
                    <div className="flex-1 min-w-0">
                      <label className="text-xs text-[var(--color-text-muted)]">القيمة</label>
                      <Input type="number" step="0.1" value={inputs.codValue} onChange={e => updateInput('codValue', Number(e.target.value))} />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">تكلفة الإعلان</p>
                  <div>
                    <label className="text-xs text-[var(--color-text-muted)]">تكلفة إعلان/طلب</label>
                    <Input type="number" value={inputs.adCostPerOrder} onChange={e => updateInput('adCostPerOrder', Number(e.target.value))} />
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium text-[var(--color-text-muted)]">المخاطر والهدف</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">معدل الإلغاء %</label>
                      <Input type="number" step="0.1" value={inputs.cancellationRate} onChange={e => updateInput('cancellationRate', Number(e.target.value))} />
                    </div>
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)]">الربح المطلوب/طلب</label>
                      <Input type="number" value={inputs.desiredProfit} onChange={e => updateInput('desiredProfit', Number(e.target.value))} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex-1 min-w-0 space-y-6">
            <Card className="top-product-panel">
              <CardContent className="py-8">
                <div className="text-center space-y-4">
                  <p className="text-lg text-white/75">السعر الموصى به</p>
                  <p className="text-5xl font-bold tabular-nums">
                    {result.recommendedPrice.toLocaleString('ar-DZ')} د.ج
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopy}
                    className="border-white/30 bg-white/15 text-white hover:bg-white/25"
                  >
                    <Copy className="h-4 w-4" />
                    {copied ? 'تم النسخ' : 'نسخ السعر'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>شرائح السعر</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: 'الحد الأدنى', price: result.minPrice, color: 'var(--color-text-muted)' },
                  { label: 'عدواني', price: result.aggressivePrice, color: 'var(--color-warning)' },
                  { label: 'موصى به', price: result.recommendedPrice, color: 'var(--color-primary)', bold: true },
                  { label: 'ممتاز', price: result.premiumPrice, color: 'var(--color-purple)' },
                ].map(tier => (
                  <div
                    key={tier.label}
                    className={`flex items-center justify-between rounded-lg p-3 border ${
                      tier.bold ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5' : 'border-[var(--color-border)]'
                    }`}
                  >
                    <span className="text-sm text-[var(--color-text-muted)]">{tier.label}</span>
                    <span
                      className={`tabular-nums ${tier.bold ? 'text-lg font-bold' : 'font-medium'}`}
                      style={{ color: tier.color }}
                    >
                      {formatCurrency(Math.round(tier.price))}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle>المؤشرات المالية</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg bg-[var(--color-soft)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">صافي الربح/طلب</p>
                    <p className="text-lg font-bold tabular-nums text-[var(--color-success)]">
                      {formatCurrency(Math.round(result.netProfit))}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--color-soft)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">هامش الربح الصافي</p>
                    <p className="text-lg font-bold tabular-nums text-[var(--color-primary)]">
                      {formatPercent(result.netMargin)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--color-soft)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">نقطة التعادل</p>
                    <p className="text-lg font-bold tabular-nums text-[var(--color-warning)]">
                      {formatCurrency(Math.round(result.breakEven))}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--color-soft)] p-3">
                    <p className="text-xs text-[var(--color-text-muted)]">الهامش الإجمالي</p>
                    <p className="text-lg font-bold tabular-nums text-[var(--color-purple)]">
                      {formatPercent(result.grossMargin)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>مؤشر المخاطر</CardTitle></CardHeader>
                <CardContent className="flex flex-col items-center gap-4">
                  <RiskMeter score={result.riskScore} level={result.riskLevel} color={result.riskColor} size="md" />
                  <p className="text-sm text-[var(--color-text-muted)] text-center">
                    التقييم: <span className="font-semibold" style={{ color: result.riskColor }}>{result.riskLevel}</span>
                  </p>
                  {riskDetail.factors.filter(f => f.penalty > 0).slice(0, 3).map(f => (
                    <div key={f.label} className="flex items-center justify-between text-xs w-full">
                      <span className="text-[var(--color-text-muted)]">{f.label}</span>
                      <Badge variant="warning">{f.penalty}- نقطة</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle>تدقيق التكاليف</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: 'التكلفة الأساسية', value: result.baseCost, color: 'var(--color-text)' },
                  { label: 'رسوم COD', value: result.cod, color: '#7F77DD' },
                  { label: 'إجمالي الربح', value: result.grossProfit, color: 'var(--color-success)' },
                  { label: 'صافي الربح', value: result.netProfit, color: 'var(--color-primary)' },
                  { label: 'هامش الربح', value: null, pct: result.netMargin, color: 'var(--color-warning)' },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between rounded-lg bg-[var(--color-soft)] p-3">
                    <span className="text-xs text-[var(--color-text-muted)]">{item.label}</span>
                    <span className="text-sm font-bold tabular-nums" style={{ color: item.color }}>
                      {item.value != null ? formatCurrency(Math.round(item.value)) : formatPercent(item.pct!)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>توزيع التكاليف</CardTitle></CardHeader>
              <CardContent>
                <div className="flex h-8 rounded-lg overflow-hidden">
                  {[
                    { label: 'المنتج', value: result.costBreakdown.product.percentage, color: '#378ADD' },
                    { label: 'اللوجستيك', value: result.costBreakdown.logistics.percentage, color: '#1D9E75' },
                    { label: 'الإعلانات', value: result.costBreakdown.ads.percentage, color: '#EF9F27' },
                    { label: 'المرتجعات', value: result.costBreakdown.returns.percentage, color: '#E24B4A' },
                    { label: 'COD', value: result.costBreakdown.cod.percentage, color: '#7F77DD' },
                    { label: 'الربح', value: result.costBreakdown.profit.percentage, color: '#1D9E75' },
                  ].map(item => (
                    <Tooltip key={item.label} content={`${item.label}: ${item.value.toFixed(1)}%`}>
                      <div
                        style={{ width: `${Math.max(item.value, 2)}%`, backgroundColor: item.color }}
                        className="h-full transition-all duration-300 cursor-pointer hover:opacity-80"
                      />
                    </Tooltip>
                  ))}
                </div>
                <div className="flex flex-wrap gap-4 mt-3 text-xs text-[var(--color-text-muted)]">
                  {[
                    { label: 'المنتج', value: result.costBreakdown.product.percentage, color: '#378ADD' },
                    { label: 'اللوجستيك', value: result.costBreakdown.logistics.percentage, color: '#1D9E75' },
                    { label: 'الإعلانات', value: result.costBreakdown.ads.percentage, color: '#EF9F27' },
                    { label: 'المرتجعات', value: result.costBreakdown.returns.percentage, color: '#E24B4A' },
                    { label: 'COD', value: result.costBreakdown.cod.percentage, color: '#7F77DD' },
                    { label: 'الربح', value: result.costBreakdown.profit.percentage, color: '#1D9E75' },
                  ].map(item => (
                    <span key={item.label} className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
                      {item.label}: {item.value.toFixed(1)}%
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfitCell({ estimate }: { estimate: ReturnType<typeof estimateProfit> }) {
  if (!estimate) return <span className="text-xs text-[var(--color-text-muted)]">—</span>;
  const tone = estimate.profit >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]';
  const detail = `صافي الإيراد دون الشحن ${formatCurrency(estimate.netRevenue)} − البضاعة ${formatCurrency(estimate.goods)} − الإعلان ${formatCurrency(estimate.ads)}${estimate.unitsEstimated ? ' (عدد القطع غير متاح، حُسب قطعة لكل طلب)' : ''}`;
  return <span title={detail} className={`font-semibold ${tone}`}>
    {formatCurrency(estimate.profit)}
    {estimate.margin !== null && <span className="ms-1 text-[11px] font-normal text-[var(--color-text-muted)]">({estimate.margin.toFixed(0)}%)</span>}
  </span>;
}

function CostForm({ name, initial, onSave }: { name: string; initial?: ProductCost; onSave: (cost: ProductCost | null) => void }) {
  const [unitCost, setUnitCost] = useState(initial ? String(initial.unitCost) : '');
  const [adPerOrder, setAdPerOrder] = useState(initial ? String(initial.adPerOrder) : '');
  const unit = Number(unitCost), ad = Number(adPerOrder || 0);
  const valid = unitCost.trim() !== '' && Number.isFinite(unit) && unit >= 0 && Number.isFinite(ad) && ad >= 0;
  return (
    <form className="space-y-4 text-sm" onSubmit={event => { event.preventDefault(); if (valid) onSave({ unitCost: unit, adPerOrder: ad }); }}>
      <p className="font-semibold break-words">{name}</p>
      <label className="block space-y-1">
        <span className="text-xs text-[var(--color-text-muted)]">تكلفة القطعة (قماش، خياطة، إكسسوارات، تغليف)</span>
        <Input type="number" inputMode="decimal" min={0} required value={unitCost} onChange={e => setUnitCost(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-[var(--color-text-muted)]">الإعلان لكل طلب (اختياري)</span>
        <Input type="number" inputMode="decimal" min={0} value={adPerOrder} onChange={e => setAdPerOrder(e.target.value)} />
      </label>
      <p className="text-[11px] leading-5 text-[var(--color-text-muted)]">الربح = إيراد المسلَّم دون الشحن − تكلفة القطع المسلَّمة − الإعلان × كل الطلبات. نفترض أن المرتجع يعود للمخزون، وشحن المرتجع غير محسوب. التكاليف محفوظة في هذا المتصفح فقط.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid}>حفظ</Button>
        {initial && <Button type="button" variant="outline" onClick={() => onSave(null)}>حذف التكلفة</Button>}
      </div>
    </form>
  );
}
