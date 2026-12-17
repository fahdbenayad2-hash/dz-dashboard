import { describe, expect, it } from 'vitest';
import type { TrackingOrder } from '@/types';
import { findWilaya } from '@/data/algeriaGeo';
import { buildShippingMap, distanceKm, HUB } from '../shippingMap';

const order = (wilaya: string, statusCategory: TrackingOrder['statusCategory'], driver = '', total = 1000): TrackingOrder => ({
  orderId: Math.random().toString(36), date: new Date('2026-12-10'), agent: '', customer: '', wilaya, trackingStatus: '', statusCategory, product: '', items: [], total, delivery: 0, driver,
});

describe('findWilaya', () => {
  it('matches names with or without accents, codes, and the English map names', () => {
    expect(findWilaya('Sétif')?.code).toBe(19);
    expect(findWilaya('setif')?.code).toBe(19);
    expect(findWilaya('16 - Alger')?.code).toBe(16);
    expect(findWilaya('Algiers')?.code).toBe(16);
    expect(findWilaya("El M'Ghair")?.shape).toBe('El Oued');
    expect(findWilaya('Atlantis')).toBeUndefined();
  });
});

describe('buildShippingMap', () => {
  it('counts shipments per wilaya and courier', () => {
    const map = buildShippingMap([
      order('Oran', 'delivered', 'A'), order('Oran', 'returned', 'A'), order('Oran', 'delivery', 'B'),
      order('Alger', 'delivered', 'B', 2500), order('Nowhere', 'delivered'),
    ]);
    const oran = map.wilayas.find(w => w.wilaya.name === 'Oran')!;
    expect(oran).toMatchObject({ shipments: 3, delivered: 1, returned: 1, outForDelivery: 1, deliveryRate: 50 });
    expect(oran.distanceKm).toBeGreaterThan(300);
    expect(map.wilayas.find(w => w.wilaya.name === 'Alger')?.distanceKm).toBe(0);
    expect(map.totals).toMatchObject({ shipments: 4, delivered: 2, returned: 1, wilayasCovered: 2, unknownWilaya: 1 });
    expect(map.couriers[0]).toMatchObject({ name: 'B', active: 1, status: 'delivering' });
  });
  it('measures distance from the Algiers warehouse', () => {
    expect(Math.round(distanceKm(HUB, findWilaya('Oran')!))).toBeGreaterThan(340);
    expect(Math.round(distanceKm(HUB, findWilaya('Oran')!))).toBeLessThan(380);
  });
});
