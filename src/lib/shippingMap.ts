import type { TrackingOrder } from '@/types';
import { findWilaya, WILAYAS, type Wilaya } from '@/data/algeriaGeo';

/** The shipping company all orders go through. */
export const CARRIER = 'NOEST';

export const HUB = WILAYAS.find(w => w.name === 'Alger')!;

export type WilayaStats = {
  wilaya: Wilaya;
  shipments: number;
  delivered: number;
  returned: number;
  /** Picked up or on the road. */
  transit: number;
  /** With the courier for delivery now. */
  outForDelivery: number;
  /** Delivered ÷ (delivered + returned); null until there is a settled order. */
  deliveryRate: number | null;
  deliveredValue: number;
  distanceKm: number;
};

export type CourierStatus = 'delivering' | 'returns' | 'done';
export type CourierStats = {
  name: string;
  shipments: number;
  delivered: number;
  returned: number;
  active: number;
  deliveryRate: number | null;
  mainWilaya: Wilaya | null;
  status: CourierStatus;
};

/** Great-circle distance in km. */
export function distanceKm(a: Wilaya, b: Wilaya) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const rate = (delivered: number, returned: number) => (delivered + returned ? (delivered / (delivered + returned)) * 100 : null);

export function buildShippingMap(orders: TrackingOrder[]) {
  const byWilaya = new Map<number, WilayaStats>();
  const couriers = new Map<string, CourierStats & { wilayaCounts: Map<number, number> }>();
  let unknownWilaya = 0;

  for (const order of orders) {
    const wilaya = findWilaya(order.wilaya);
    if (!wilaya) { unknownWilaya++; continue; }
    let w = byWilaya.get(wilaya.code);
    if (!w) byWilaya.set(wilaya.code, w = { wilaya, shipments: 0, delivered: 0, returned: 0, transit: 0, outForDelivery: 0, deliveryRate: null, deliveredValue: 0, distanceKm: 0 });
    w.shipments++;
    const category = order.statusCategory;
    if (category === 'delivered') { w.delivered++; w.deliveredValue += order.total; }
    else if (category === 'returned') w.returned++;
    else if (category === 'transit') w.transit++;
    else if (category === 'delivery') w.outForDelivery++;

    const name = order.driver.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    let c = couriers.get(name.toLowerCase());
    if (!c) couriers.set(name.toLowerCase(), c = { name, shipments: 0, delivered: 0, returned: 0, active: 0, deliveryRate: null, mainWilaya: null, status: 'done', wilayaCounts: new Map() });
    c.shipments++;
    if (category === 'delivered') c.delivered++;
    else if (category === 'returned') c.returned++;
    else if (category === 'delivery' || category === 'transit') c.active++;
    c.wilayaCounts.set(wilaya.code, (c.wilayaCounts.get(wilaya.code) ?? 0) + 1);
  }

  const wilayas = [...byWilaya.values()].map(w => ({
    ...w,
    deliveryRate: rate(w.delivered, w.returned),
    distanceKm: w.wilaya.code === HUB.code ? 0 : Math.round(distanceKm(HUB, w.wilaya)),
  })).sort((a, b) => b.shipments - a.shipments);

  const courierList: CourierStats[] = [...couriers.values()].map(({ wilayaCounts, ...c }) => {
    const top = [...wilayaCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const deliveryRate = rate(c.delivered, c.returned);
    const status: CourierStatus = c.active > 0 ? 'delivering' : deliveryRate !== null && deliveryRate < 70 && c.delivered + c.returned >= 5 ? 'returns' : 'done';
    return { ...c, deliveryRate, mainWilaya: top ? byWilaya.get(top[0])!.wilaya : null, status };
  }).sort((a, b) => b.active - a.active || b.shipments - a.shipments);

  const sum = (pick: (w: WilayaStats) => number) => wilayas.reduce((total, w) => total + pick(w), 0);
  const delivered = sum(w => w.delivered);
  const returned = sum(w => w.returned);
  return {
    wilayas,
    couriers: courierList,
    totals: {
      shipments: sum(w => w.shipments),
      delivered,
      returned,
      transit: sum(w => w.transit),
      outForDelivery: sum(w => w.outForDelivery),
      deliveryRate: rate(delivered, returned),
      wilayasCovered: wilayas.length,
      distanceKm: sum(w => w.distanceKm * w.shipments),
      couriers: courierList.length,
      unknownWilaya,
    },
  };
}
