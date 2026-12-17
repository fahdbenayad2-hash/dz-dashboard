import { describe, expect, it } from 'vitest';
import { buildSearchResults } from '../quickSearch';
import type { Order, TrackingOrder } from '@/types';

const orders: Order[] = [{ id: 32731, date: '2026-12-17 16:45', customer: 'Sara', phone: '0672 78 41 30', wilaya: 'Oran', status: 'Pending', product: 'Robe', total: 6000, delivery: 800, agent: 'A' }];
const tracking: TrackingOrder[] = [{ orderId: 'ZR-991', date: new Date('2026-12-10'), agent: 'A', customer: 'Sara', wilaya: 'Oran', trackingStatus: 'Livré', statusCategory: 'delivered', product: 'Robe Lina', total: 6000, delivery: 800, driver: '' }];
const pages = [{ to: '/returns', label: 'المرتجعات', description: 'أين ترجع الطلبات' }];

describe('quick search', () => {
  it('needs two characters', () => {
    expect(buildSearchResults('s', { pages, orders, tracking })).toEqual([]);
  });
  it('finds orders by phone digits ignoring spaces', () => {
    const results = buildSearchResults('0672784130', { pages, orders, tracking });
    expect(results.map(r => r.key)).toEqual(['order-32731']);
    expect(results[0].to).toBe('/orders?age=all&q=32731');
  });
  it('finds customers, tracking, products and pages', () => {
    expect(buildSearchResults('sara', { pages, orders, tracking }).map(r => r.group)).toEqual(['order', 'tracking']);
    expect(buildSearchResults('lina', { pages, orders, tracking }).map(r => r.key)).toEqual(['product-Robe Lina']);
    expect(buildSearchResults('zr-9', { pages, orders, tracking })[0].to).toBe('/tracking?q=ZR-991&order=ZR-991');
    expect(buildSearchResults('المرتجعات', { pages, orders, tracking })[0].group).toBe('page');
  });
});
