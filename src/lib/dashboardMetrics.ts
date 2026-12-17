import { businessDate } from './businessDate';
import { expandProductOrders } from './orderItems';
import type { Order, TrackingOrder } from '@/types';

import { normalizeStatus } from './status';
export { normalizeStatus } from './status';

export function parseOrderDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function isValidDate(d: unknown): d is Date {
  return d instanceof Date && !isNaN(d.getTime());
}

export function getDateISOString(date: Date): string {
  return businessDate(date);
}

export function getDateISOStringLocal(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getOrderMetrics(orders: Order[]) {
  const totalOrders = orders.length;
  const confirmedOrders = orders.filter(o => normalizeStatus(o.status) === 'Confirmed').length;
  const failedOrders = orders.filter(o => normalizeStatus(o.status) === 'Failed').length;
  const pendingOrders = orders.filter(o => normalizeStatus(o.status) === 'Pending').length;
  const waitingOrders = orders.filter(o => normalizeStatus(o.status) === 'Waiting').length;
  const cancellationRate = totalOrders > 0 ? (failedOrders / totalOrders) * 100 : 0;
  const grossRevenue = orders.reduce((s, o) => s + o.total, 0);
  const confirmedRevenue = orders.filter(o => normalizeStatus(o.status) === 'Confirmed').reduce((s, o) => s + o.total, 0);
  const averageOrderValue = confirmedOrders > 0 ? confirmedRevenue / confirmedOrders : 0;
  const netAfterDelivery = orders.reduce((s, o) => s + o.total - o.delivery, 0);

  return {
    totalOrders, confirmedOrders, failedOrders, pendingOrders, waitingOrders,
    cancellationRate, grossRevenue, confirmedRevenue, averageOrderValue, netAfterDelivery,
  };
}

export function getStatusDistribution(orders: Order[]) {
  const distribution = [
    { status: 'Confirmed', value: orders.filter(o => normalizeStatus(o.status) === 'Confirmed').length },
    { status: 'Failed', value: orders.filter(o => normalizeStatus(o.status) === 'Failed').length },
    { status: 'Pending', value: orders.filter(o => normalizeStatus(o.status) === 'Pending').length },
    { status: 'Waiting', value: orders.filter(o => normalizeStatus(o.status) === 'Waiting').length },
  ];
  return distribution;
}

export function getDailyConfirmedRevenue(orders: Order[], days: number) {
  const today = new Date();
  const dateLabels = [...Array(days)].map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (days - 1 - i));
    return getDateISOString(d);
  });

  const confirmedOrders = orders.filter(o => normalizeStatus(o.status) === 'Confirmed');

  const trendData = dateLabels.map(date => {
    const dayOrders = confirmedOrders.filter(o => {
      const d = parseOrderDate(o.date);
      return d && getDateISOString(d) === date;
    });
    return {
      date,
      revenue: dayOrders.reduce((s, o) => s + o.total, 0),
    };
  });

  return trendData;
}

export function filterLastDays(orders: Order[], days: number) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return orders.filter(o => {
    const d = parseOrderDate(o.date);
    return d && d >= cutoff;
  });
}

export function getAgentOrderCounts(orders: Order[]) {
  const agentMap = new Map<string, number>();
  orders.forEach(o => {
    if (o.agent) agentMap.set(o.agent, (agentMap.get(o.agent) || 0) + 1);
  });
  return [...agentMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
}

export function getTopWilayas(orders: Order[]) {
  const wilayaMap = new Map<string, number>();
  orders.forEach(o => {
    if (o.wilaya) wilayaMap.set(o.wilaya, (wilayaMap.get(o.wilaya) || 0) + 1);
  });
  return [...wilayaMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
}

export function getTopProducts(orders: Order[]) {
  const productMap = new Map<string, number>();
  orders.forEach(o => {
    if (o.product) productMap.set(o.product, (productMap.get(o.product) || 0) + o.total);
  });
  return [...productMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
}

// ── Tracking-specific metrics ──

export function getTrackingMetrics(tracking: TrackingOrder[]) {
  const total = tracking.length;
  const delivered = tracking.filter(t => t.statusCategory === 'delivered').length;
  const returned = tracking.filter(t => t.statusCategory === 'returned').length;
  const inTransit = tracking.filter(t => t.statusCategory === 'transit').length;
  const inDelivery = tracking.filter(t => t.statusCategory === 'delivery').length;
  const others = tracking.filter(t => t.statusCategory === 'others').length;
  const orderValue = tracking.reduce((s, t) => s + t.total, 0);
  const settled = getSettledMetrics(tracking);
  const deliveredRevenue = settled.deliveredRevenue;
  const avgOrderValue = settled.avgOrderValue;
  const netRevenue = settled.netRevenue;
  const deliveryRate = settled.deliveryRate;
  const returnRate = settled.cancellationRate;

  return { total, delivered, returned, inTransit, inDelivery, others, orderValue, deliveredRevenue, avgOrderValue, netRevenue, deliveryRate, returnRate };
}

export function getSettledMetrics(tracking: TrackingOrder[]) {
  const delivered = tracking.filter(t => t.statusCategory === 'delivered');
  const returned = tracking.filter(t => t.statusCategory === 'returned');
  const settled = delivered.length + returned.length;
  const cancellationRate = settled > 0 ? (returned.length / settled) * 100 : 0;
  const deliveryRate = settled > 0 ? (delivered.length / settled) * 100 : 0;
  const deliveredRevenue = delivered.reduce((s, t) => s + t.total, 0);
  const avgOrderValue = delivered.length > 0 ? deliveredRevenue / delivered.length : 0;
  const netRevenue = delivered.reduce((s, t) => s + t.total - t.delivery, 0);
  const result = { settledCount: settled, deliveredCount: delivered.length, returnedCount: returned.length, cancellationRate, deliveryRate, deliveredRevenue, avgOrderValue, netRevenue };
  return result;
}

export function getTrackingStatusDistribution(tracking: TrackingOrder[]) {
  const delivered = tracking.filter(t => t.statusCategory === 'delivered').length;
  const returned = tracking.filter(t => t.statusCategory === 'returned').length;
  const inTransit = tracking.filter(t => t.statusCategory === 'transit').length;
  const inDelivery = tracking.filter(t => t.statusCategory === 'delivery').length;
  const others = tracking.filter(t => t.statusCategory === 'others').length;
  return { delivered, returned, inTransit, inDelivery, others };
}

export function getAgentCountsTracking(tracking: TrackingOrder[]) {
  const map = new Map<string, number>();
  tracking.forEach(t => {
    if (t.agent) map.set(t.agent, (map.get(t.agent) || 0) + 1);
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
}

export function getAgentDataTracking(tracking: TrackingOrder[]) {
  const map = new Map<string, { total: number; delivered: number; returned: number; deliveredRevenue: number }>();
  tracking.forEach(t => {
    if (!t.agent) return;
    const existing = map.get(t.agent) || { total: 0, delivered: 0, returned: 0, deliveredRevenue: 0 };
    existing.total++;
    if (t.statusCategory === 'delivered') { existing.delivered++; existing.deliveredRevenue += t.total; }
    if (t.statusCategory === 'returned') existing.returned++;
    map.set(t.agent, existing);
  });
  return [...map.entries()]
    .map(([name, d]) => {
      const settled = d.delivered + d.returned;
      return {
        name,
        totalOrders: d.total,
        confirmedOrders: d.delivered,
        failedOrders: d.returned,
        cancellationRate: settled > 0 ? (d.returned / settled) * 100 : 0,
        deliveredRevenue: d.deliveredRevenue,
        avgOrderValue: d.delivered > 0 ? d.deliveredRevenue / d.delivered : 0,
      };
    })
    .sort((a, b) => b.totalOrders - a.totalOrders);
}

export function getWilayaCountsTracking(tracking: TrackingOrder[]) {
  const map = new Map<string, number>();
  tracking.forEach(t => {
    if (t.wilaya) map.set(t.wilaya, (map.get(t.wilaya) || 0) + 1);
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
}

export function getProductCountsTracking(tracking: TrackingOrder[]) {
  return getDeliveredProductSummary(tracking)
    .map(item => [item.name, item.revenue] as [string, number])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
}

export function getDeliveredProductSummary(tracking: TrackingOrder[]) {
  const map = new Map<string, number>();
  const orders = new Map<string, number>();
  expandProductOrders(tracking)
    .filter(t => t.statusCategory === 'delivered')
    .forEach(t => {
      if (!t.product) return;
      map.set(t.product, (map.get(t.product) || 0) + t.total);
      orders.set(t.product, (orders.get(t.product) || 0) + 1);
    });
  return [...map.entries()].map(([name, revenue]) => ({ name, revenue, orders: orders.get(name) || 0 }));
}

export function getProductOrderCountsTracking(tracking: TrackingOrder[]) {
  const map = new Map<string, number>();
  expandProductOrders(tracking)
    .filter(t => t.statusCategory === 'delivered')
    .forEach(t => {
      if (t.product) map.set(t.product, (map.get(t.product) || 0) + 1);
    });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
}

export function getProductPerformance(tracking: TrackingOrder[]) {
  const map = new Map<string, { orders: number; delivered: number; returned: number; deliveredRevenue: number; deliveredShipping: number; units: number; deliveredUnits: number; unknownQuantity: boolean; incompleteRevenue: boolean }>();
  expandProductOrders(tracking).forEach(t => {
    if (!t.product) return;
    const current = map.get(t.product) || { orders: 0, delivered: 0, returned: 0, deliveredRevenue: 0, deliveredShipping: 0, units: 0, deliveredUnits: 0, unknownQuantity: false, incompleteRevenue: false };
    current.orders++;
    current.units += t.quantity ?? 0;
    current.unknownQuantity ||= t.quantity === undefined;
    if (t.statusCategory === 'delivered') {
      current.delivered++;
      current.deliveredRevenue += t.total;
      current.deliveredShipping += t.delivery;
      current.deliveredUnits += t.quantity ?? 0;
      current.incompleteRevenue ||= !!t.itemDataMissing;
    }
    if (t.statusCategory === 'returned') current.returned++;
    map.set(t.product, current);
  });

  const products = [...map.entries()]
    .map(([name, values]) => {
      const settled = values.delivered + values.returned;
      return {
        name,
        orders: values.orders,
        delivered: values.delivered,
        returned: values.returned,
        units: values.unknownQuantity ? null : values.units,
        deliveredUnits: values.unknownQuantity ? null : values.deliveredUnits,
        revenue: values.deliveredRevenue,
        deliveredShipping: values.deliveredShipping,
        revenueComplete: !values.incompleteRevenue,
        deliveryRate: settled > 0 ? values.delivered / settled * 100 : 0,
        avgValue: values.delivered > 0 ? values.deliveredRevenue / values.delivered : 0,
      };
    })
    .sort((a, b) => b.orders - a.orders);

  return {
    products,
    top: products[0] || null,
    totalOrders: tracking.length,
    deliveredRevenue: tracking.filter(order => order.statusCategory === 'delivered').reduce((sum, order) => sum + order.total, 0),
  };
}

export function getMonthlyRevenueTracking(tracking: TrackingOrder[]) {
  const map = new Map<string, { orders: number; revenue: number }>();
  tracking.forEach(t => {
    if (!isValidDate(t.date)) return;
    const key = t.date.getFullYear() + '-' + String(t.date.getMonth() + 1).padStart(2, '0');
    const existing = map.get(key) || { orders: 0, revenue: 0 };
    existing.orders++;
    if (t.statusCategory === 'delivered') existing.revenue += t.total;
    map.set(key, existing);
  });
  const sorted = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  return sorted.slice(-6);
}

export function getDailyRevenueTracking(tracking: TrackingOrder[], days: number, referenceDate?: Date) {
  const ref = referenceDate || new Date();
  const dateLabels = [...Array(days)].map((_, i) => {
    const d = new Date(ref);
    d.setDate(d.getDate() - (days - 1 - i));
    return getDateISOString(d);
  });

  const daily = new Map(dateLabels.map(date => [date, { date, revenue: 0, orders: 0 }]));
  for (const order of tracking) {
    if (!isValidDate(order.date)) continue;
    const day = daily.get(getDateISOString(order.date));
    if (!day) continue;
    day.orders++;
    if (order.statusCategory === 'delivered') day.revenue += order.total;
  }
  return [...daily.values()];
}

export function filterTrackingLastDays(tracking: TrackingOrder[], days: number) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return tracking.filter(t => isValidDate(t.date) && t.date >= cutoff);
}

export const ARABIC_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function formatMonthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split('-');
  return `${ARABIC_MONTHS[parseInt(month) - 1] || ''} ${year}`;
}

export function getMonthlyBreakdown(tracking: TrackingOrder[], yearMonth: string) {
  const filtered = tracking.filter(t => {
    if (!isValidDate(t.date)) return false;
    const key = t.date.getFullYear() + '-' + String(t.date.getMonth() + 1).padStart(2, '0');
    return key === yearMonth;
  });
  const daysInMonth = new Date(parseInt(yearMonth.split('-')[0]), parseInt(yearMonth.split('-')[1]), 0).getDate();
  const lastDayOfMonth = new Date(parseInt(yearMonth.split('-')[0]), parseInt(yearMonth.split('-')[1]), 0);
  return {
    orders: filtered,
    metrics: getTrackingMetrics(filtered),
    statusDist: getTrackingStatusDistribution(filtered),
    topProducts: getProductOrderCountsTracking(filtered),
    topWilayas: getWilayaCountsTracking(filtered),
    dailyTrend: getDailyRevenueTracking(filtered, daysInMonth, lastDayOfMonth),
    periodLabel: formatMonthLabel(yearMonth),
  };
}

export function getPeriodBreakdown(tracking: TrackingOrder[], from: Date, to: Date) {
  const filtered = tracking.filter(t => isValidDate(t.date) && t.date! >= from && t.date! <= to);
  const days = Math.max(Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1, 1);
  const label = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')} → ${to.getFullYear()}-${String(to.getMonth() + 1).padStart(2, '0')}-${String(to.getDate()).padStart(2, '0')}`;
  return {
    orders: filtered,
    metrics: getTrackingMetrics(filtered),
    statusDist: getTrackingStatusDistribution(filtered),
    topProducts: getProductOrderCountsTracking(filtered),
    topWilayas: getWilayaCountsTracking(filtered),
    dailyTrend: getDailyRevenueTracking(filtered, days, to),
    periodLabel: label,
  };
}

export function getAvailableMonths(tracking: TrackingOrder[]): string[] {
  const set = new Set<string>();
  tracking.forEach(t => {
    if (!isValidDate(t.date)) return;
    set.add(t.date.getFullYear() + '-' + String(t.date.getMonth() + 1).padStart(2, '0'));
  });
  return [...set].sort().reverse();
}

export function getLast3MonthsSummary(tracking: TrackingOrder[]) {
  const now = new Date();
  return [0, 1, 2].map(offset => {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const filtered = tracking.filter(t => {
      if (!isValidDate(t.date)) return false;
      const k = t.date.getFullYear() + '-' + String(t.date.getMonth() + 1).padStart(2, '0');
      return k === key;
    });
    return { month: key, ...getTrackingMetrics(filtered) };
  });
}

// ── FEAT-4: Yearly Report ──

export function getYearlyBreakdown(tracking: TrackingOrder[], year: number) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    const filtered = tracking.filter(t => {
      if (!isValidDate(t.date)) return false;
      return t.date.getFullYear() === year && t.date.getMonth() === i;
    });
    const settled = getSettledMetrics(filtered);
    const all = getTrackingMetrics(filtered);
    return {
      month: key,
      label: ARABIC_MONTHS[i],
      totalOrders: all.total,
      delivered: all.delivered,
      returned: all.returned,
      inProgress: all.inTransit + all.inDelivery,
      deliveryRate: settled.deliveryRate,
      cancellationRate: settled.cancellationRate,
      revenue: settled.deliveredRevenue,
      netRevenue: settled.netRevenue,
      avgOrderValue: settled.avgOrderValue,
    };
  });
  return months;
}

export function getYearComparison(tracking: TrackingOrder[], year: number) {
  const currentYear = getYearlyBreakdown(tracking, year);
  const previousYear = getYearlyBreakdown(tracking, year - 1);

  const settledRate = (months: ReturnType<typeof getYearlyBreakdown>, field: 'delivered' | 'returned') => {
    const settled = months.reduce((sum, month) => sum + month.delivered + month.returned, 0);
    return settled ? months.reduce((sum, month) => sum + month[field], 0) / settled * 100 : 0;
  };
  const sumYear = (months: ReturnType<typeof getYearlyBreakdown>) => ({
    totalOrders: months.reduce((s, m) => s + m.totalOrders, 0),
    delivered: months.reduce((s, m) => s + m.delivered, 0),
    returned: months.reduce((s, m) => s + m.returned, 0),
    revenue: months.reduce((s, m) => s + m.revenue, 0),
    netRevenue: months.reduce((s, m) => s + m.netRevenue, 0),
    avgDeliveryRate: settledRate(months, 'delivered'),
    avgCancellationRate: settledRate(months, 'returned'),
  });

  const current = sumYear(currentYear);
  const previous = sumYear(previousYear);

  const growth = (curr: number, prev: number) =>
    prev > 0 ? ((curr - prev) / prev) * 100 : 0;

  return {
    year,
    current,
    previous,
    currentMonths: currentYear,
    previousMonths: previousYear,
    growth: {
      orders: growth(current.totalOrders, previous.totalOrders),
      revenue: growth(current.revenue, previous.revenue),
      netRevenue: growth(current.netRevenue, previous.netRevenue),
      deliveryRate: current.avgDeliveryRate - previous.avgDeliveryRate,
    },
  };
}

export function getYearlyTopProducts(tracking: TrackingOrder[], year: number, limit = 15) {
  const map = new Map<string, { revenue: number; orders: number; delivered: number; returned: number }>();
  expandProductOrders(tracking)
    .filter(t => isValidDate(t.date) && t.date.getFullYear() === year && t.product)
    .forEach(t => {
      const e = map.get(t.product) || { revenue: 0, orders: 0, delivered: 0, returned: 0 };
      e.orders++;
      if (t.statusCategory === 'delivered') { e.revenue += t.total; e.delivered++; }
      if (t.statusCategory === 'returned') e.returned++;
      map.set(t.product, e);
    });
  return [...map.entries()]
    .map(([name, d]) => ({
      name,
      revenue: d.revenue,
      orders: d.orders,
      returned: d.returned,
      deliveryRate: d.delivered + d.returned > 0 ? (d.delivered / (d.delivered + d.returned)) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function getYearlyTopWilayas(tracking: TrackingOrder[], year: number, limit = 20) {
  const map = new Map<string, { orders: number; delivered: number; returned: number; revenue: number }>();
  tracking
    .filter(t => isValidDate(t.date) && t.date.getFullYear() === year && t.wilaya)
    .forEach(t => {
      const e = map.get(t.wilaya) || { orders: 0, delivered: 0, returned: 0, revenue: 0 };
      e.orders++;
      if (t.statusCategory === 'delivered') { e.delivered++; e.revenue += t.total; }
      if (t.statusCategory === 'returned') e.returned++;
      map.set(t.wilaya, e);
    });
  return [...map.entries()]
    .map(([wilaya, d]) => {
      const settled = d.delivered + d.returned;
      return { wilaya, ...d, deliveryRate: settled > 0 ? (d.delivered / settled) * 100 : 0 };
    })
    .sort((a, b) => b.orders - a.orders)
    .slice(0, limit);
}

// ── FEAT-5: Agent Daily Monitoring ──

export function getAgentDailyStats(tracking: TrackingOrder[], date: string) {
  const dayOrders = tracking.filter(t =>
    isValidDate(t.date) && getDateISOString(t.date) === date
  );
  const agentMap = new Map<string, { orders: number; delivered: number; returned: number; revenue: number }>();
  dayOrders.forEach(t => {
    if (!t.agent) return;
    const e = agentMap.get(t.agent) || { orders: 0, delivered: 0, returned: 0, revenue: 0 };
    e.orders++;
    if (t.statusCategory === 'delivered') { e.delivered++; e.revenue += t.total; }
    if (t.statusCategory === 'returned') e.returned++;
    agentMap.set(t.agent, e);
  });
  return [...agentMap.entries()].map(([name, d]) => ({
    name,
    orders: d.orders,
    delivered: d.delivered,
    returned: d.returned,
    revenue: d.revenue,
    settled: d.delivered + d.returned,
    cancellationRate: (d.delivered + d.returned) > 0
      ? (d.returned / (d.delivered + d.returned)) * 100 : null,
  })).sort((a, b) => b.orders - a.orders);
}

export function getAgentLast7Days(tracking: TrackingOrder[]) {
  const days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return getDateISOString(d);
  });
  const daySet = new Set(days);
  const grouped = new Map(days.map(day => [day, new Map<string, { orders: number; delivered: number; returned: number; revenue: number }>()]));
  for (const order of tracking) {
    if (!order.agent || !isValidDate(order.date)) continue;
    const day = getDateISOString(order.date);
    if (!daySet.has(day)) continue;
    const agents = grouped.get(day)!;
    const row = agents.get(order.agent) ?? { orders: 0, delivered: 0, returned: 0, revenue: 0 };
    row.orders++;
    if (order.statusCategory === 'delivered') { row.delivered++; row.revenue += order.total; }
    if (order.statusCategory === 'returned') row.returned++;
    agents.set(order.agent, row);
  }
  return days.map(date => ({ date, label: date.slice(5), agents: [...grouped.get(date)!.entries()].map(([name, row]) => ({
    name, ...row, settled: row.delivered + row.returned,
    cancellationRate: row.delivered + row.returned > 0 ? row.returned / (row.delivered + row.returned) * 100 : null,
  })).sort((a, b) => b.orders - a.orders) }));
}

export function getAgentDailyVsMonthlyAvg(tracking: TrackingOrder[], agentName: string) {
  const now = new Date();
  const currentMonthKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const todayKey = getDateISOString(now);

  const monthOrders = tracking.filter(t =>
    t.agent === agentName &&
    isValidDate(t.date) &&
    (t.date.getFullYear() + '-' + String(t.date.getMonth() + 1).padStart(2, '0')) === currentMonthKey
  );
  const todayOrders = monthOrders.filter(t => getDateISOString(t.date!) === todayKey);
  const daysElapsed = now.getDate();
  const dailyAvgOrders = daysElapsed > 0 ? monthOrders.length / daysElapsed : 0;
  const todayCount = todayOrders.length;
  const performanceVsAvg = dailyAvgOrders > 0 ? ((todayCount - dailyAvgOrders) / dailyAvgOrders) * 100 : 0;

  return { dailyAvgOrders, todayCount, performanceVsAvg, daysElapsed };
}

export function getPeriodOrders(orders: Order[], from: Date, to: Date) {
  const filtered = orders.filter(o => {
    const d = parseOrderDate(o.date);
    return d && d >= from && d <= to;
  });
  return {
    ordersToday: filtered.length,
    revenueToday: filtered.reduce((s, o) => s + o.total, 0),
  };
}

export function getPeriodDelivered(tracking: TrackingOrder[], from: Date, to: Date) {
  return tracking.filter(t =>
    t.statusCategory === 'delivered' &&
    isValidDate(t.date) &&
    t.date >= from && t.date <= to
  ).length;
}

export function getPeriodRevenue(tracking: TrackingOrder[], from: Date, to: Date) {
  return tracking
    .filter(t => t.statusCategory === 'delivered' && isValidDate(t.date) && t.date >= from && t.date <= to)
    .reduce((s, t) => s + t.total, 0);
}

export function filterByPeriod<T extends { date: Date | null }>(items: T[], from: Date, to: Date): T[] {
  return items.filter(t => isValidDate(t.date) && t.date! >= from && t.date! <= to);
}

export interface Delta { text: string; direction: 'up' | 'down' | 'flat' }

/** Relative change of a count or amount against the previous period. */
export function percentDelta(current: number, previous: number): Delta | null {
  if (previous <= 0) return null;
  const change = (current - previous) / previous * 100;
  if (Math.abs(change) < 0.5) return { text: '0%', direction: 'flat' };
  return { text: `${Math.abs(change).toFixed(change >= 10 || change <= -10 ? 0 : 1)}%`, direction: change > 0 ? 'up' : 'down' };
}

/** Change of a percentage expressed in points. */
export function pointDelta(current: number, previous: number, hasPrevious: boolean): Delta | null {
  if (!hasPrevious) return null;
  const change = current - previous;
  if (Math.abs(change) < 0.05) return { text: '0 نقطة', direction: 'flat' };
  return { text: `${Math.abs(change).toFixed(1)} نقطة`, direction: change > 0 ? 'up' : 'down' };
}

/** The window of equal length that ends right before `from`. */
export function previousPeriod(from: Date, to: Date) {
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000));
  const prevFrom = new Date(from);
  prevFrom.setDate(prevFrom.getDate() - days);
  return { from: prevFrom, to: new Date(from.getTime() - 1) };
}
