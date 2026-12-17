import { describe, expect, it } from 'vitest';
import { buildReturnsAnalysis, groupReturns } from '../returnsAnalysis';
import type { TrackingOrder } from '@/types';

const t = (statusCategory: TrackingOrder['statusCategory'], wilaya: string, total = 1000, delivery = 400): TrackingOrder => ({
  orderId: Math.random().toString(), date: new Date('2026-12-01'), agent: 'A', customer: 'c', wilaya, trackingStatus: '',
  statusCategory, product: 'P', total, delivery, driver: '',
});

describe('returns analysis', () => {
  it('rates returns over settled orders only', () => {
    const rows = groupReturns([t('delivered', 'Oran'), t('returned', 'Oran'), t('returned', 'Oran'), t('transit', 'Oran'), t('delivered', 'Alger')], o => o.wilaya);
    expect(rows[0]).toMatchObject({ name: 'Oran', settled: 3, returned: 2, delivered: 1, returnedValue: 2000 });
    expect(rows[0].rate).toBeCloseTo(66.67, 1);
    expect(rows[1]).toMatchObject({ name: 'Alger', returned: 0, rate: 0 });
  });

  it('totals values and labels empty keys', () => {
    const result = buildReturnsAnalysis([t('returned', '', 3000, 500), t('delivered', 'Oran')]);
    expect(result).toMatchObject({ settled: 2, returned: 1, rate: 50, returnedValue: 3000, returnedShipping: 500 });
    expect(result.byWilaya.map(r => r.name)).toEqual(['غير محدد', 'Oran']);
    expect(result.byDriver[0].name).toBe('غير محدد');
  });
});
