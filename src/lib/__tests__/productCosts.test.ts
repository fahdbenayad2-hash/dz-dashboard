import { describe, expect, it } from 'vitest';
import { estimateProfit } from '../productCosts';

describe('estimateProfit', () => {
  const product = { orders: 10, delivered: 6, deliveredUnits: 8, revenue: 40000, deliveredShipping: 4000 };
  it('subtracts shipping, goods and ads', () => {
    const result = estimateProfit(product, { unitCost: 2000, adPerOrder: 300 })!;
    expect(result.netRevenue).toBe(36000);
    expect(result.goods).toBe(16000);
    expect(result.ads).toBe(3000);
    expect(result.profit).toBe(17000);
    expect(result.margin).toBeCloseTo(47.2, 1);
  });
  it('needs a cost and falls back to delivered orders for pieces', () => {
    expect(estimateProfit(product, undefined)).toBeNull();
    const result = estimateProfit({ ...product, deliveredUnits: null }, { unitCost: 1000, adPerOrder: 0 })!;
    expect(result.goods).toBe(6000);
    expect(result.unitsEstimated).toBe(true);
  });
});
