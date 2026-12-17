import type { TrackingOrder } from '@/types';
import { expandProductOrders } from './orderItems';

/** Groups with fewer settled orders than this are flagged as a small sample. */
export const MIN_SAMPLE = 10;

export interface ReturnRow {
  name: string;
  settled: number;
  delivered: number;
  returned: number;
  /** Returned share of settled (delivered + returned) orders, in percent. */
  rate: number;
  returnedValue: number;
}

export function groupReturns(tracking: TrackingOrder[], keyOf: (order: TrackingOrder) => string): ReturnRow[] {
  const groups = new Map<string, ReturnRow>();
  for (const order of tracking) {
    if (order.statusCategory !== 'delivered' && order.statusCategory !== 'returned') continue;
    const name = keyOf(order).trim() || 'غير محدد';
    const row = groups.get(name) ?? { name, settled: 0, delivered: 0, returned: 0, rate: 0, returnedValue: 0 };
    row.settled++;
    if (order.statusCategory === 'returned') {
      row.returned++;
      row.returnedValue += order.total;
    } else {
      row.delivered++;
    }
    groups.set(name, row);
  }
  return [...groups.values()]
    .map(row => ({ ...row, rate: row.settled ? row.returned / row.settled * 100 : 0 }))
    .sort((a, b) => b.returned - a.returned || b.rate - a.rate);
}

export function buildReturnsAnalysis(tracking: TrackingOrder[]) {
  const returnedOrders = tracking.filter(t => t.statusCategory === 'returned');
  const settled = returnedOrders.length + tracking.filter(t => t.statusCategory === 'delivered').length;
  return {
    settled,
    returned: returnedOrders.length,
    rate: settled ? returnedOrders.length / settled * 100 : 0,
    returnedValue: returnedOrders.reduce((sum, t) => sum + t.total, 0),
    returnedShipping: returnedOrders.reduce((sum, t) => sum + t.delivery, 0),
    byWilaya: groupReturns(tracking, t => t.wilaya),
    byProduct: groupReturns(expandProductOrders(tracking), t => t.product),
    byAgent: groupReturns(tracking, t => t.agent),
    byDriver: groupReturns(tracking, t => t.driver),
  };
}
