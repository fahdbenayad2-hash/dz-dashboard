import { useCallback, useEffect, useState } from 'react';

/** Costs entered by the owner. Saved on this device only until there is a database. */
export interface ProductCost {
  /** Cost of one piece: fabric, sewing, accessories, packaging. */
  unitCost: number;
  /** Advertising spent per order, delivered or not. */
  adPerOrder: number;
}

const KEY = 'dz-product-costs';

export function loadProductCosts(): Record<string, ProductCost> {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const valid: Record<string, ProductCost> = {};
    for (const [name, cost] of Object.entries(parsed as Record<string, Partial<ProductCost>>)) {
      const unitCost = Number(cost?.unitCost), adPerOrder = Number(cost?.adPerOrder ?? 0);
      if (Number.isFinite(unitCost) && unitCost >= 0 && Number.isFinite(adPerOrder) && adPerOrder >= 0) valid[name] = { unitCost, adPerOrder };
    }
    return valid;
  } catch {
    return {};
  }
}

export function useProductCosts() {
  const [costs, setCosts] = useState<Record<string, ProductCost>>(loadProductCosts);
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === KEY) setCosts(loadProductCosts()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const setCost = useCallback((name: string, cost: ProductCost | null) => {
    setCosts(previous => {
      const next = { ...previous };
      if (cost) next[name] = cost; else delete next[name];
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
      return next;
    });
  }, []);
  return { costs, setCost };
}

export interface ProfitInput {
  orders: number;
  delivered: number;
  deliveredUnits: number | null;
  revenue: number;
  deliveredShipping: number;
}

/**
 * Estimated profit of a product in the period:
 * delivered revenue without shipping − piece cost × delivered pieces − ads × all orders.
 * Returned goods are assumed back in stock; return shipping is not included.
 */
export function estimateProfit(product: ProfitInput, cost: ProductCost | undefined) {
  if (!cost) return null;
  const units = product.deliveredUnits ?? product.delivered;
  const netRevenue = product.revenue - product.deliveredShipping;
  const goods = cost.unitCost * units;
  const ads = cost.adPerOrder * product.orders;
  const profit = netRevenue - goods - ads;
  return { profit, netRevenue, goods, ads, unitsEstimated: product.deliveredUnits === null, margin: netRevenue > 0 ? profit / netRevenue * 100 : null };
}
