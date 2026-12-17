import { describe, expect, it } from 'vitest';
import { getActionQueue, matchesAge, orderAgeDays, parseAgeFilter } from '../actionQueue';
import type { Order } from '@/types';

const now = new Date('2026-12-17T10:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const order = (days: number, status: Order['status'] = 'Pending', agent = 'A'): Order => ({
  id: days, date: daysAgo(days), customer: 'c', phone: '0', wilaya: 'w', status, product: 'p', total: 1, delivery: 0, agent,
});

describe('action queue', () => {
  it('counts whole days', () => {
    expect(orderAgeDays(order(0), now)).toBe(0);
    expect(orderAgeDays(order(5), now)).toBe(5);
    expect(orderAgeDays({ date: 'bad' }, now)).toBeNull();
  });

  it('ignores orders older than 14 days and settled orders', () => {
    const queue = getActionQueue([order(1), order(5, 'Waiting', 'B'), order(14), order(15), order(40), order(2, 'Confirmed'), order(3, 'Failed')], now);
    expect(queue.total).toBe(3);
    expect(queue.buckets).toEqual({ '0-3': 1, '4-7': 1, '8-14': 1 });
    expect(queue.byAgent).toEqual([['A', 2], ['B', 1]]);
  });

  it('filters by age bucket', () => {
    expect(matchesAge(order(10), 'recent', now)).toBe(true);
    expect(matchesAge(order(15), 'recent', now)).toBe(false);
    expect(matchesAge(order(15), 'old', now)).toBe(true);
    expect(matchesAge(order(6), '4-7', now)).toBe(true);
    expect(matchesAge({ date: '' }, 'all', now)).toBe(true);
    expect(parseAgeFilter('nope')).toBe('recent');
  });
});
