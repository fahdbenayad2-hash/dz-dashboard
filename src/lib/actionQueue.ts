import type { Order } from '@/types';
import { businessDate } from './businessDate';
import { normalizeStatus } from './status';

/** Orders older than this are no longer worth following up. */
export const ACTION_WINDOW_DAYS = 14;

export type AgeBucket = '0-3' | '4-7' | '8-14' | 'old';
export type AgeFilter = 'recent' | AgeBucket | 'all';

export const ageFilterLabels: Record<AgeFilter, string> = {
  recent: `آخر ${ACTION_WINDOW_DAYS} يوماً`,
  '0-3': 'من 0 إلى 3 أيام',
  '4-7': 'من 4 إلى 7 أيام',
  '8-14': 'من 8 إلى 14 يوماً',
  old: `أقدم من ${ACTION_WINDOW_DAYS} يوماً`,
  all: 'كل التواريخ',
};

export function parseAgeFilter(value: string | null): AgeFilter {
  return value && value in ageFilterLabels ? value as AgeFilter : 'recent';
}

const dayNumber = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** Whole business days since the order was created, or null when the date is unusable. */
export function orderAgeDays(order: Pick<Order, 'date'>, now = new Date()): number | null {
  if (!order.date) return null;
  const created = new Date(order.date);
  if (Number.isNaN(created.getTime())) return null;
  return Math.max(0, dayNumber(businessDate(now)) - dayNumber(businessDate(created)));
}

export function ageBucket(age: number): AgeBucket {
  if (age <= 3) return '0-3';
  if (age <= 7) return '4-7';
  if (age <= ACTION_WINDOW_DAYS) return '8-14';
  return 'old';
}

export function matchesAge(order: Pick<Order, 'date'>, filter: AgeFilter, now = new Date()): boolean {
  if (filter === 'all') return true;
  const age = orderAgeDays(order, now);
  if (age === null) return false;
  if (filter === 'recent') return age <= ACTION_WINDOW_DAYS;
  return ageBucket(age) === filter;
}

export const isActionable = (order: Order) => {
  const status = normalizeStatus(order.status);
  return status === 'Pending' || status === 'Waiting';
};

/** Pending or waiting orders from the last 14 days, split by age and agent. */
export function getActionQueue(orders: Order[], now = new Date()) {
  const buckets: Record<Exclude<AgeBucket, 'old'>, number> = { '0-3': 0, '4-7': 0, '8-14': 0 };
  const agents = new Map<string, number>();
  let total = 0;
  for (const order of orders) {
    if (!isActionable(order)) continue;
    const age = orderAgeDays(order, now);
    if (age === null || age > ACTION_WINDOW_DAYS) continue;
    total++;
    buckets[ageBucket(age) as Exclude<AgeBucket, 'old'>]++;
    const agent = order.agent?.trim() || 'بدون وكيل';
    agents.set(agent, (agents.get(agent) ?? 0) + 1);
  }
  const byAgent = [...agents].sort((a, b) => b[1] - a[1]);
  return { total, buckets, byAgent };
}
