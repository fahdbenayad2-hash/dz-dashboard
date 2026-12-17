import type { Order, TrackingOrder } from '@/types';

export interface SearchResult {
  key: string;
  group: 'page' | 'order' | 'tracking' | 'product';
  title: string;
  subtitle?: string;
  amount?: number;
  to: string;
}

const PER_GROUP = 6;
const normalize = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (value: string) => value.replace(/\D/g, '');

export function buildSearchResults(
  raw: string,
  { pages, orders, tracking }: { pages: { to: string; label: string; description: string }[]; orders: Order[]; tracking: TrackingOrder[] },
): SearchResult[] {
  const query = normalize(raw);
  if (query.length < 2) return [];
  const queryDigits = digits(query);
  const numeric = queryDigits.length >= 3 && queryDigits.length === query.replace(/[\s+-]/g, '').length;
  const has = (value: string) => normalize(value).includes(query);
  const phoneMatch = (value: string) => numeric && digits(value).includes(queryDigits);

  const results: SearchResult[] = pages
    .filter(page => has(page.label) || has(page.description))
    .slice(0, PER_GROUP)
    .map(page => ({ key: `page-${page.to}`, group: 'page', title: page.label, subtitle: page.description, to: page.to }));

  const orderHits = orders
    .filter(o => String(o.id).includes(query) || phoneMatch(o.phone) || has(o.customer))
    .sort((a, b) => b.id - a.id)
    .slice(0, PER_GROUP);
  results.push(...orderHits.map(o => ({
    key: `order-${o.id}`, group: 'order' as const, title: `#${o.id} · ${o.customer || 'بدون اسم'}`,
    subtitle: [o.wilaya, o.agent, o.date.slice(0, 10)].filter(Boolean).join(' · '), amount: o.total,
    to: `/orders?age=all&q=${encodeURIComponent(String(o.id))}`,
  })));

  const trackingHits = tracking
    .filter(t => t.orderId.toLowerCase().includes(query) || has(t.customer))
    .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
    .slice(0, PER_GROUP);
  results.push(...trackingHits.map(t => ({
    key: `tracking-${t.orderId}`, group: 'tracking' as const, title: `${t.orderId} · ${t.customer || 'بدون اسم'}`,
    subtitle: [t.wilaya, t.trackingStatus].filter(Boolean).join(' · '), amount: t.total,
    to: `/tracking?q=${encodeURIComponent(t.orderId)}&order=${encodeURIComponent(t.orderId)}`,
  })));

  if (!numeric) {
    const products = new Set<string>();
    for (const t of tracking) {
      for (const name of t.items?.length ? t.items.map(i => i.name) : [t.product]) {
        if (name && has(name)) products.add(name);
        if (products.size >= PER_GROUP) break;
      }
      if (products.size >= PER_GROUP) break;
    }
    results.push(...[...products].map(name => ({ key: `product-${name}`, group: 'product' as const, title: name, to: `/products?q=${encodeURIComponent(name)}` })));
  }

  return results;
}
