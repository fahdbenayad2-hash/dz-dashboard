import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { Box, Building2, Layers, Maximize2, Minus, Plus, Route, Search, Tag, Truck, Warehouse, X } from 'lucide-react';
import type { TrackingOrder } from '@/types';
import { WILAYA_SHAPES, MAP_WIDTH, MAP_HEIGHT } from '@/data/algeriaShapes';
import { findWilaya, project } from '@/data/algeriaGeo';
import { buildShippingMap, CARRIER, HUB, type CourierStats, type CourierStatus, type WilayaStats } from '@/lib/shippingMap';
import { filterByPeriod } from '@/lib/dashboardMetrics';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { useUrlState } from '@/hooks/useUrlState';
import { matchesText } from '@/lib/suggest';

// Official NOEST logos (noest-dz.com): light version for dark surfaces, colour version for light ones.
const LOGO_LIGHT = `${import.meta.env.BASE_URL}brands/noest-light.png`;
const LOGO_COLOR = `${import.meta.env.BASE_URL}brands/noest-color.png`;

const periods = [
  { key: '7', label: '7 أيام' },
  { key: '30', label: '30 يوماً' },
  { key: '90', label: '90 يوماً' },
  { key: '0', label: 'الكل' },
];

type Metric = 'rate' | 'volume' | 'returns';
const metrics: { key: Metric; label: string }[] = [
  { key: 'rate', label: 'نسبة التوصيل' },
  { key: 'volume', label: 'حجم الشحن' },
  { key: 'returns', label: 'المرتجعات' },
];

const statusInfo: Record<CourierStatus, { label: string; color: string }> = {
  delivering: { label: 'يوصّل الآن', color: 'var(--color-success)' },
  returns: { label: 'مرتجعات مرتفعة', color: 'var(--color-danger)' },
  done: { label: 'لا شحنات حالية', color: 'var(--color-text-muted)' },
};

type View = { x: number; y: number; w: number; h: number };
const ALL: View = { x: -20, y: -20, w: MAP_WIDTH + 40, h: MAP_HEIGHT + 40 };
/** Northern Algeria, where most parcels go. */
const NORTH: View = { x: 285, y: -14, w: 585, h: 330 };

const pct = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)}%`);

function rateColor(rate: number | null) {
  if (rate === null) return 'var(--color-text-muted)';
  if (rate >= 85) return 'var(--color-success)';
  if (rate >= 70) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

export function ShippingMap({ trackingOrders }: { trackingOrders: TrackingOrder[] }) {
  const [rawDays, setRawDays] = useUrlState('days', '30');
  const [rawMetric, setRawMetric] = useUrlState('metric', 'rate');
  const [selectedName, setSelectedName] = useUrlState('wilaya');
  const days = periods.some(p => p.key === rawDays) ? Number(rawDays) : 30;
  const metric: Metric = metrics.some(m => m.key === rawMetric) ? rawMetric as Metric : 'rate';

  const periodOrders = useMemo(() => {
    if (!days) return trackingOrders;
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - (days - 1));
    from.setHours(0, 0, 0, 0);
    return filterByPeriod(trackingOrders, from, to);
  }, [trackingOrders, days]);

  const map = useMemo(() => buildShippingMap(periodOrders), [periodOrders]);
  const selected = selectedName ? map.wilayas.find(w => w.wilaya.name === selectedName) ?? null : null;
  const [courier, setCourier] = useState<string | null>(null);

  // Wilayas served by the highlighted courier.
  const courierWilayas = useMemo(() => {
    if (!courier) return null;
    const codes = new Set<number>();
    for (const order of periodOrders) {
      if (order.driver.trim().replace(/\s+/g, ' ').toLowerCase() !== courier.toLowerCase()) continue;
      const w = findWilaya(order.wilaya);
      if (w) codes.add(w.code);
    }
    return codes;
  }, [courier, periodOrders]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="live-badge"><span className="live-dot" />مباشر</span>
          <LiveClock />
          <span className="text-xs text-[var(--color-text-muted)]">تتحدث البيانات كل دقيقة</span>
        </div>
        <Pills label="الفترة" options={periods} value={String(days)} onChange={setRawDays} />
      </div>

      {/* Panel first so it sits on the right (start side) on large screens; on phones the map comes first. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <FleetPanel map={map} selectedCourier={courier} onCourier={setCourier} onWilaya={name => setSelectedName(name)} selectedWilaya={selectedName} />
        <MapStage
          map={map}
          metric={metric}
          onMetric={value => setRawMetric(value)}
          selected={selected}
          onSelect={name => setSelectedName(name ?? '')}
          highlight={courierWilayas}
          courier={courier}
          onClearCourier={() => setCourier(null)}
          periodOrders={periodOrders}
        />
      </div>

      <p className="text-[11px] text-[var(--color-text-muted)]">
        حدود الولايات: geoBoundaries (2017، 48 ولاية) © OpenStreetMap contributors. الولايات العشر الجديدة تظهر كنقاط داخل ولايتها الأم.
        {map.totals.unknownWilaya > 0 && ` · ${formatNumber(map.totals.unknownWilaya)} شحنة بولاية غير معروفة لم تُرسم.`}
      </p>
    </div>
  );
}

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  return <span className="font-mono text-xs tabular-nums text-[var(--color-text-muted)]" dir="ltr">{now.toLocaleTimeString('en-GB')}</span>;
}

/* ------------------------------------------------------------------ map */

function MapStage({ map, metric, onMetric, selected, onSelect, highlight, courier, onClearCourier, periodOrders }: {
  map: ReturnType<typeof buildShippingMap>;
  metric: Metric;
  onMetric: (metric: Metric) => void;
  selected: WilayaStats | null;
  onSelect: (name: string | null) => void;
  highlight: Set<number> | null;
  courier: string | null;
  onClearCourier: () => void;
  periodOrders: TrackingOrder[];
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const coarse = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse), (max-width: 1024px)').matches, []);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [tilt, setTilt] = useState(!coarse);
  const [view, setView] = useState<View>(() => (coarse ? ALL : NORTH));
  const [hover, setHover] = useState<{ stats: WilayaStats; x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);

  const max = Math.max(1, ...map.wilayas.map(w => w.shipments));
  const radius = (n: number) => 3.2 + 10 * Math.sqrt(n / max);
  const hub = project(HUB.lon, HUB.lat);

  // Shape colour: the wilaya and its newer children are summed on the old border.
  const shapeStats = useMemo(() => {
    const byShape = new Map<string, { shipments: number; delivered: number; returned: number }>();
    for (const w of map.wilayas) {
      const s = byShape.get(w.wilaya.shape) ?? { shipments: 0, delivered: 0, returned: 0 };
      s.shipments += w.shipments; s.delivered += w.delivered; s.returned += w.returned;
      byShape.set(w.wilaya.shape, s);
    }
    return byShape;
  }, [map.wilayas]);
  const shapeMax = Math.max(1, ...[...shapeStats.values()].map(s => s.shipments));

  const shapeFill = (name: string) => {
    const s = shapeStats.get(name);
    if (!s || !s.shipments) return 'rgba(255,255,255,0.025)';
    const volume = Math.sqrt(s.shipments / shapeMax);
    const settled = s.delivered + s.returned;
    if (metric === 'volume') return `color-mix(in srgb, var(--color-primary) ${Math.round(12 + 58 * volume)}%, transparent)`;
    if (metric === 'returns') {
      const r = settled ? s.returned / settled : 0;
      return `color-mix(in srgb, var(--color-danger) ${Math.round(8 + 70 * Math.min(1, r / 0.35))}%, transparent)`;
    }
    if (!settled) return 'rgba(255,255,255,0.05)';
    const rate = s.delivered / settled;
    // 60% → red, 95% → green.
    const t = Math.max(0, Math.min(1, (rate - 0.6) / 0.35));
    return `color-mix(in srgb, color-mix(in srgb, var(--color-success) ${Math.round(t * 100)}%, var(--color-danger)) ${Math.round(18 + 40 * volume)}%, transparent)`;
  };

  // Routes from the warehouse, busiest first; only the busiest carry moving parcels.
  const routes = useMemo(() => map.wilayas.filter(w => w.wilaya.code !== HUB.code).map((w, index) => {
    const [x, y] = project(w.wilaya.lon, w.wilaya.lat);
    const dx = x - hub[0], dy = y - hub[1];
    const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(90, len * 0.22);
    const cx = (hub[0] + x) / 2 - (dy / len) * bend;
    const cy = (hub[1] + y) / 2 + (dx / len) * bend - bend * 0.35;
    return { w, d: `M${hub[0].toFixed(1)},${hub[1].toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`, animated: index < (coarse ? 5 : 12) };
  }), [map.wilayas, hub, coarse]);

  // Mouse-wheel zoom over the map (non-passive so the page does not scroll).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      zoomAt(event.deltaY < 0 ? 0.8 : 1.25, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  });

  function zoomAt(factor: number, fx = 0.5, fy = 0.5) {
    setView(v => {
      const w = Math.max(120, Math.min(ALL.w * 1.2, v.w * factor));
      const h = w * (v.h / v.w);
      return { x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h };
    });
  }

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, view, moved: false };
  };
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x, dy = event.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) { d.moved = true; event.currentTarget.setPointerCapture(event.pointerId); setHover(null); }
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = Math.max(d.view.w / rect.width, d.view.h / rect.height);
    setView({ ...d.view, x: d.view.x - dx * scale, y: d.view.y - dy * scale });
  };
  const endDrag = () => { setTimeout(() => { drag.current = null; }, 0); };
  const clicked = () => !drag.current?.moved;

  const showHover = (stats: WilayaStats, event: { clientX: number; clientY: number }) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || drag.current?.moved) return;
    setHover({ stats, x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  const textSize = Math.max(6, view.w / 58);
  // Busiest wilayas get their name first; a name is skipped where it would overlap another.
  const labels = useMemo(() => {
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const fits = (b: typeof placed[number]) => !placed.some(p => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
    placed.push({ x0: hub[0] - textSize * 2.4, x1: hub[0] + textSize * 2.4, y0: hub[1] + textSize * 0.6, y1: hub[1] + textSize * 2.2 });
    const ordered = selected ? [selected, ...map.wilayas.filter(w => w !== selected)] : map.wilayas;
    const out: { code: number; ar: string; x: number; y: number }[] = [];
    for (const w of ordered) {
      const [x, y] = project(w.wilaya.lon, w.wilaya.lat);
      const r = radius(w.shipments) * (view.w / ALL.w) ** 0.6;
      const half = (w.wilaya.ar.length * textSize * 0.55) / 2 + textSize * 0.2;
      const ty = y - r - textSize * 0.45;
      const box = { x0: x - half, x1: x + half, y0: ty - textSize, y1: ty + textSize * 0.2 };
      if (w !== selected && !fits(box)) continue;
      placed.push(box);
      out.push({ code: w.wilaya.code, ar: w.wilaya.ar, x, y: ty });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.wilayas, selected, textSize, view.w, max]);
  const zoomed = view.w < ALL.w * 0.75;
  const t = map.totals;

  return (
    <section ref={stageRef} className="map-stage dark relative isolate overflow-hidden rounded-[26px]" aria-label={`خريطة شحن ${CARRIER} في الجزائر`}>
      {/* Top bar */}
      <div className="absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className="map-chip-group" role="group" aria-label="طريقة التلوين">
          {metrics.map(m => (
            <button key={m.key} type="button" aria-pressed={metric === m.key} onClick={() => onMetric(m.key)} className={`map-chip ${metric === m.key ? 'is-on' : ''}`}>{m.label}</button>
          ))}
        </div>
        <div className="map-chip-group" role="group" aria-label="طبقات الخريطة">
          <button type="button" aria-pressed={showRoutes} onClick={() => setShowRoutes(v => !v)} className={`map-chip ${showRoutes ? 'is-accent' : ''}`}><Route className="h-3.5 w-3.5" />المسارات</button>
          <button type="button" aria-pressed={showLabels} onClick={() => setShowLabels(v => !v)} className={`map-chip ${showLabels ? 'is-accent' : ''}`}><Tag className="h-3.5 w-3.5" />الأسماء</button>
          <button type="button" aria-pressed={tilt} onClick={() => setTilt(v => !v)} className={`map-chip ${tilt ? 'is-accent' : ''}`}><Box className="h-3.5 w-3.5" />3D</button>
        </div>
      </div>

      {/* Carrier badge */}
      <div className="absolute right-3 top-[60px] z-20 flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/45 px-3 py-2">
        <img src={LOGO_LIGHT} alt={CARRIER} width={110} height={32} className="h-7 w-auto" />
        <span className="border-r border-white/15 pr-2.5 text-[10.5px] leading-tight text-white/60">من مستودع<br /><b className="text-white/85">الجزائر العاصمة</b></span>
      </div>

      {courier && (
        <div className="absolute right-3 top-[118px] z-20 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 py-1 pe-1 ps-3 text-xs text-white/90">
          ولايات المندوب: <b className="max-w-40 truncate">{courier}</b>
          <button type="button" onClick={onClearCourier} aria-label="إلغاء تمييز المندوب" className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* Map */}
      <div className={`map-plane ${tilt ? 'is-tilted' : ''}`}>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          preserveAspectRatio="xMidYMid meet"
          className={`h-full w-full select-none ${zoomed ? 'touch-none' : 'touch-pan-y'} cursor-grab active:cursor-grabbing`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={() => setHover(null)}
          onClick={() => { if (clicked()) onSelect(null); }}
          role="img"
          aria-label={`الولايات ملونة حسب الأداء، ومسارات شحن ${CARRIER} من مستودع الجزائر`}
        >
          <defs>
            <radialGradient id="hub-glow">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.85" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="route-grad" x1="0" x2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.15" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.75" />
            </linearGradient>
          </defs>

          {/* Shadow under the country gives the plate some depth when tilted. */}
          <g transform="translate(6 10)" opacity="0.55">
            {WILAYA_SHAPES.map(s => <path key={s.name} d={s.d} fill="#000" />)}
          </g>
          <g>
            {WILAYA_SHAPES.map(s => {
              const isSelected = selected?.wilaya.shape === s.name;
              const dimmed = highlight && ![...highlight].some(code => map.wilayas.find(w => w.wilaya.code === code)?.wilaya.shape === s.name);
              const main = map.wilayas.find(w => w.wilaya.shape === s.name && w.wilaya.code <= 48);
              return (
                <path
                  key={s.name}
                  d={s.d}
                  className="map-shape"
                  style={{ fill: shapeFill(s.name), opacity: dimmed ? 0.25 : 1 }}
                  stroke={isSelected ? 'var(--color-primary)' : 'rgba(255,255,255,0.16)'}
                  strokeWidth={isSelected ? 2.2 : 0.7}
                  vectorEffect="non-scaling-stroke"
                  onPointerMove={main ? event => showHover(main, event) : undefined}
                  onClick={main ? event => { event.stopPropagation(); if (clicked()) onSelect(main.wilaya.name); } : undefined}
                />
              );
            })}
          </g>

          {showRoutes && (
            <g fill="none" strokeLinecap="round">
              {routes.map(r => {
                const off = highlight && !highlight.has(r.w.wilaya.code);
                const width = 0.6 + 2.6 * Math.sqrt(r.w.shipments / max);
                return (
                  <g key={r.w.wilaya.code} opacity={off ? 0.08 : selected && selected.wilaya.code !== r.w.wilaya.code ? 0.3 : 1}>
                    <path d={r.d} stroke="url(#route-grad)" strokeWidth={width} vectorEffect="non-scaling-stroke" />
                    {r.animated && <path d={r.d} className="route-flow" stroke="#fff" strokeWidth={width + 0.8} strokeDasharray="1 22" vectorEffect="non-scaling-stroke" />}
                  </g>
                );
              })}
            </g>
          )}

          {/* Wilaya points */}
          <g>
            {map.wilayas.map(w => {
              const [x, y] = project(w.wilaya.lon, w.wilaya.lat);
              const r = radius(w.shipments) * (view.w / ALL.w) ** 0.6;
              const color = metric === 'returns' ? 'var(--color-danger)' : metric === 'volume' ? 'var(--color-primary)' : rateColor(w.deliveryRate);
              const off = highlight && !highlight.has(w.wilaya.code);
              const isSelected = selected?.wilaya.code === w.wilaya.code;
              return (
                <g
                  key={w.wilaya.code}
                  opacity={off ? 0.18 : 1}
                  className="cursor-pointer"
                  onPointerMove={event => { event.stopPropagation(); showHover(w, event); }}
                  onClick={event => { event.stopPropagation(); if (clicked()) onSelect(isSelected ? null : w.wilaya.name); }}
                >
                  <circle cx={x} cy={y} r={r * 2.4} fill={color} opacity={0.14} />
                  {w.outForDelivery > 0 && <circle cx={x} cy={y} r={r * 1.6} fill="none" stroke={color} strokeWidth={0.8} vectorEffect="non-scaling-stroke" className="map-ping" />}
                  <circle cx={x} cy={y} r={r} fill={color} stroke={isSelected ? '#fff' : 'rgba(0,0,0,0.5)'} strokeWidth={isSelected ? 2 : 0.8} vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
          </g>

          {/* Warehouse */}
          <g pointerEvents="none">
            <circle cx={hub[0]} cy={hub[1]} r={view.w / 22} fill="url(#hub-glow)" />
            <circle cx={hub[0]} cy={hub[1]} r={view.w / 70} fill="none" stroke="var(--color-primary)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" className="map-ping" />
            <circle cx={hub[0]} cy={hub[1]} r={view.w / 150} fill="#fff" stroke="var(--color-primary)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </g>

          {showLabels && (
            <g pointerEvents="none" fontFamily="Cairo, sans-serif" fontWeight={700} textAnchor="middle">
              {labels.map(l => <text key={l.code} x={l.x} y={l.y} fontSize={textSize} className="map-label">{l.ar}</text>)}
              <text x={hub[0]} y={hub[1] + textSize * 1.9} fontSize={textSize * 0.9} className="map-label is-hub">المستودع</text>
            </g>
          )}
        </svg>
      </div>

      {/* Hover card */}
      {hover && !selected && (
        <div className="pointer-events-none absolute z-30 w-52 rounded-2xl border border-white/10 bg-[#17120f]/95 p-3 text-xs text-white/90 shadow-2xl"
          style={{ left: Math.min(hover.x + 14, (stageRef.current?.clientWidth ?? 400) - 220), top: Math.max(8, hover.y - 20) }}>
          <p className="mb-1.5 text-sm font-bold">{hover.stats.wilaya.ar} <span className="font-normal text-white/50">{hover.stats.wilaya.name}</span></p>
          <Row label="شحنات" value={formatNumber(hover.stats.shipments)} />
          <Row label="نسبة التوصيل" value={pct(hover.stats.deliveryRate)} color={rateColor(hover.stats.deliveryRate)} />
          <Row label="في الطريق" value={formatNumber(hover.stats.transit + hover.stats.outForDelivery)} />
        </div>
      )}

      {selected && <WilayaCard stats={selected} orders={periodOrders} onClose={() => onSelect(null)} />}

      {/* Zoom */}
      <div className="absolute bottom-24 left-3 z-20 flex flex-col gap-1.5 sm:bottom-20">
        <button type="button" className="map-icon-btn" onClick={() => zoomAt(0.7)} aria-label="تكبير"><Plus className="h-4 w-4" /></button>
        <button type="button" className="map-icon-btn" onClick={() => zoomAt(1.4)} aria-label="تصغير"><Minus className="h-4 w-4" /></button>
        <button type="button" className="map-icon-btn" onClick={() => setView(v => (v === NORTH ? ALL : NORTH))} aria-label={view === NORTH ? 'كل الجزائر' : 'الشمال'} title={view === NORTH ? 'كل الجزائر' : 'الشمال'}><Maximize2 className="h-4 w-4" /></button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-24 right-3 z-20 hidden rounded-2xl border border-white/10 bg-black/40 px-3 py-2 text-[11px] text-white/70 sm:bottom-20 sm:block">
        {metric === 'rate' ? (
          <div className="flex items-center gap-3">
            <Dot color="var(--color-success)" label="85%+" />
            <Dot color="var(--color-warning)" label="70–85%" />
            <Dot color="var(--color-danger)" label="أقل من 70%" />
          </div>
        ) : <span>حجم النقطة = عدد الشحنات</span>}
      </div>

      {/* Stats strip */}
      <div className="map-strip absolute inset-x-3 bottom-3 z-20">
        <Strip value={formatNumber(t.shipments)} label="شحنة" />
        <Strip value={formatNumber(t.transit + t.outForDelivery)} label="في الطريق" accent />
        <Strip value={pct(t.deliveryRate)} label="نسبة التوصيل" />
        <Strip value={`${t.wilayasCovered}/58`} label="ولاية مغطاة" />
        <Strip value={`${formatNumber(Math.round(t.distanceKm))} كم`} label="مسافة تقديرية" wide />
      </div>
    </section>
  );
}

function WilayaCard({ stats, orders, onClose }: { stats: WilayaStats; orders: TrackingOrder[]; onClose: () => void }) {
  const couriers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders) {
      if (findWilaya(order.wilaya)?.code !== stats.wilaya.code) continue;
      const name = order.driver.trim().replace(/\s+/g, ' ');
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [orders, stats.wilaya.code]);
  const settled = stats.delivered + stats.returned;

  return (
    <div className="absolute left-3 top-16 z-30 w-[min(300px,calc(100%-24px))] rounded-[22px] border border-white/10 bg-[#17120f]/95 p-4 text-white/90 shadow-2xl">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] text-white/50">الولاية {String(stats.wilaya.code).padStart(2, '0')}</p>
          <h3 className="text-lg font-bold leading-tight">{stats.wilaya.ar}</h3>
          <p className="text-xs text-white/50">{stats.wilaya.name} · {stats.distanceKm ? `${formatNumber(stats.distanceKm)} كم من المستودع` : 'مقر المستودع'}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <Mini value={formatNumber(stats.shipments)} label="شحنات" />
        <Mini value={formatNumber(stats.delivered)} label="مسلّمة" color="var(--color-success)" />
        <Mini value={formatNumber(stats.returned)} label="مرتجعة" color="var(--color-danger)" />
      </div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-white/60">نسبة التوصيل</span><b style={{ color: rateColor(stats.deliveryRate) }}>{pct(stats.deliveryRate)}</b></div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${stats.deliveryRate ?? 0}%`, background: rateColor(stats.deliveryRate) }} />
      </div>
      <Row label="في الطريق / قيد التوزيع" value={`${formatNumber(stats.transit)} / ${formatNumber(stats.outForDelivery)}`} />
      <Row label="قيمة المسلَّم" value={formatCurrency(stats.deliveredValue)} />
      {settled < 10 && <p className="mt-1 text-[11px] text-white/45">عينة صغيرة: أقل من 10 طلبات محسومة.</p>}
      {couriers.length > 0 && (
        <div className="mt-3 border-t border-white/10 pt-3">
          <p className="mb-1.5 text-[11px] text-white/50">أكثر المندوبين هنا</p>
          {couriers.map(([name, n]) => <Row key={name} label={name} value={formatNumber(n)} />)}
        </div>
      )}
      <Link to={`/tracking?q=${encodeURIComponent(stats.wilaya.name)}`} className="mt-3 flex h-9 items-center justify-center rounded-full bg-white text-sm font-semibold text-[#17120f] hover:bg-white/90">عرض شحنات الولاية</Link>
    </div>
  );
}

/* ---------------------------------------------------------------- panel */

function FleetPanel({ map, selectedCourier, onCourier, onWilaya, selectedWilaya }: {
  map: ReturnType<typeof buildShippingMap>;
  selectedCourier: string | null;
  onCourier: (name: string | null) => void;
  onWilaya: (name: string) => void;
  selectedWilaya: string;
}) {
  const [tab, setTab] = useState<'couriers' | 'wilayas'>('couriers');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | CourierStatus>('all');
  const [limit, setLimit] = useState(40);

  const counts = useMemo(() => {
    const c = { all: map.couriers.length, delivering: 0, returns: 0, done: 0 };
    for (const x of map.couriers) c[x.status]++;
    return c;
  }, [map.couriers]);

  const couriers = map.couriers.filter(c => (filter === 'all' || c.status === filter) && (!query || matchesText(c.name, query) || (c.mainWilaya && (matchesText(c.mainWilaya.name, query) || c.mainWilaya.ar.includes(query)))));
  const wilayas = map.wilayas.filter(w => !query || matchesText(w.wilaya.name, query) || w.wilaya.ar.includes(query));

  return (
    <aside className="surface-card order-last flex max-h-[640px] min-h-0 flex-col lg:order-none lg:max-h-[min(78vh,760px)] overflow-hidden rounded-[26px] border border-[var(--color-border)] bg-[var(--color-card)]">
      {/* Company */}
      <div className="border-b border-[var(--color-border)] p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <img src={LOGO_COLOR} alt={CARRIER} width={150} height={44} className="h-10 w-auto dark:hidden" />
            <img src={LOGO_LIGHT} alt={CARRIER} width={150} height={44} className="hidden h-10 w-auto dark:block" />
            <p className="mt-1.5 flex items-center gap-1 text-xs text-[var(--color-text-muted)]"><Truck className="h-3.5 w-3.5" />شركة الشحن · <Warehouse className="h-3.5 w-3.5" />المستودع: الجزائر العاصمة</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <PanelStat value={formatNumber(counts.delivering)} label="يوصّلون الآن" color="var(--color-success)" />
          <PanelStat value={formatNumber(map.totals.couriers)} label="مندوب" />
          <PanelStat value={formatNumber(map.totals.outForDelivery)} label="قيد التوزيع" />
        </div>
      </div>

      <div className="space-y-3 p-4 pb-2">
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full bg-[var(--color-soft)] p-1">
          {([['couriers', 'المندوبون', Layers], ['wilayas', 'الولايات', Building2]] as const).map(([key, label, Icon]) => (
            <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => { setTab(key); setLimit(40); }}
              className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-sm font-semibold transition-colors ${tab === key ? 'bg-[var(--color-text)] text-[var(--color-bg)]' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
              <Icon className="h-3.5 w-3.5" />{label}
            </button>
          ))}
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input value={query} onChange={e => { setQuery(e.target.value); setLimit(40); }} placeholder={tab === 'couriers' ? 'ابحث عن مندوب أو ولاية...' : 'ابحث عن ولاية...'} aria-label="بحث"
            className="h-10 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-soft)] pe-3 ps-10 text-sm placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/35" />
        </label>
        {tab === 'couriers' && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="تصفية المندوبين">
            {(['all', 'delivering', 'returns', 'done'] as const).map(key => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${filter === key ? 'border-transparent bg-[var(--color-text)] text-[var(--color-bg)]' : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
                {key !== 'all' && <span className="h-1.5 w-1.5 rounded-full" style={{ background: statusInfo[key].color }} />}
                {key === 'all' ? 'الكل' : statusInfo[key].label}
                <span className="tabular-nums opacity-70">{counts[key]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="glass-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {tab === 'couriers' ? (
          <>
            {couriers.slice(0, limit).map(c => (
              <CourierRow key={c.name} courier={c} active={selectedCourier === c.name} onClick={() => onCourier(selectedCourier === c.name ? null : c.name)} />
            ))}
            {!couriers.length && <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">{map.couriers.length ? 'لا نتائج' : 'لا توجد أسماء مندوبين في هذه الفترة'}</p>}
          </>
        ) : (
          wilayas.slice(0, limit).map(w => (
            <button key={w.wilaya.code} type="button" onClick={() => onWilaya(w.wilaya.name)}
              className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-right transition-colors hover:bg-[var(--color-hover)] ${selectedWilaya === w.wilaya.name ? 'bg-[var(--color-hover)]' : ''}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-soft)] text-xs font-bold tabular-nums">{String(w.wilaya.code).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{w.wilaya.ar}</span>
                <span className="mt-1 flex items-center gap-2">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--color-soft)]"><span className="block h-full rounded-full" style={{ width: `${w.deliveryRate ?? 0}%`, background: rateColor(w.deliveryRate) }} /></span>
                  <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">{pct(w.deliveryRate)}</span>
                </span>
              </span>
              <span className="text-left">
                <span className="block text-sm font-bold tabular-nums">{formatNumber(w.shipments)}</span>
                <span className="block text-[10px] text-[var(--color-text-muted)]">شحنة</span>
              </span>
            </button>
          ))
        )}
        {(tab === 'couriers' ? couriers.length : wilayas.length) > limit && (
          <button type="button" onClick={() => setLimit(l => l + 60)} className="mx-auto mt-2 block rounded-full border border-[var(--color-border)] px-4 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]">عرض المزيد</button>
        )}
      </div>
    </aside>
  );
}

const AVATAR_COLORS = ['#f59e0b', '#ec4899', '#8b5cf6', '#10b981', '#06b6d4', '#ef4444', '#84cc16', '#6366f1'];
function initials(name: string) {
  const parts = name.split(' ').filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}
function hashColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function CourierRow({ courier, active, onClick }: { courier: CourierStats; active: boolean; onClick: () => void }) {
  const info = statusInfo[courier.status];
  const color = hashColor(courier.name);
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-right transition-colors hover:bg-[var(--color-hover)] ${active ? 'bg-[var(--color-hover)] ring-1 ring-[var(--color-primary)]/40' : ''}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#1b1512]" style={{ background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #fff))` }} dir="ltr">{initials(courier.name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold" dir="auto">{courier.name}</span>
        <span className="block truncate text-[11px] text-[var(--color-text-muted)]">
          {courier.mainWilaya?.ar ?? '—'} · {formatNumber(courier.shipments)} شحنة · {pct(courier.deliveryRate)}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-soft)] px-2 py-1 text-[10.5px] font-semibold" style={{ color: info.color }}>
        <span className={`h-1.5 w-1.5 rounded-full ${courier.status === 'delivering' ? 'live-dot-sm' : ''}`} style={{ background: info.color }} />
        {courier.status === 'delivering' ? `${courier.active} نشطة` : info.label}
      </span>
    </button>
  );
}

/* --------------------------------------------------------------- pieces */

function Pills({ label, options, value, onChange }: { label: string; options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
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

function Strip({ value, label, accent, wide }: { value: string; label: string; accent?: boolean; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? 'hidden sm:block' : ''}`}>
      <p className={`truncate text-base font-bold tabular-nums leading-tight sm:text-lg ${accent ? 'text-[var(--color-success)]' : 'text-white'}`}>{value}</p>
      <p className="truncate text-[10.5px] text-white/50">{label}</p>
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-0.5 text-xs">
      <span className="min-w-0 truncate text-white/60" dir="auto">{label}</span>
      <b className="shrink-0 tabular-nums" style={color ? { color } : undefined}>{value}</b>
    </div>
  );
}

function Mini({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <div className="rounded-xl bg-white/5 px-1 py-2">
      <p className="text-base font-bold tabular-nums leading-tight" style={color ? { color } : undefined}>{value}</p>
      <p className="text-[10px] text-white/50">{label}</p>
    </div>
  );
}

function PanelStat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--color-soft)] px-1 py-2">
      <p className="text-base font-bold tabular-nums leading-tight" style={color ? { color } : undefined}>{value}</p>
      <p className="text-[10px] text-[var(--color-text-muted)]">{label}</p>
    </div>
  );
}

function Dot({ color, label }: { color: string; label: string }) {
  return <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{label}</span>;
}

