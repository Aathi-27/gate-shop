// The datastore and the outbound notification are the two dependency edges this shop has on purpose.
// Both can be broken from the environment, so the fault harness can disable them without touching code.
//
//   DB_MODE=fail      every datastore call throws
//   DB_MODE=slow      every datastore call takes DB_DELAY_MS (default 3000)
//   NOTIFY_MODE=fail  the confirmation call throws
//   NOTIFY_MODE=skip  the confirmation call is not made at all
//
// Orders live in memory plus a JSON file when the filesystem allows it. On a serverless host that file is
// per instance, which is a real property of this deployment, not a hidden one: /api/health reports the
// store mode so the gate can see which one it is talking to.

import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const DB_MODE = process.env.DB_MODE || 'ok';
const NOTIFY_MODE = process.env.NOTIFY_MODE || 'ok';
const DELAY_MS = Number(process.env.DB_DELAY_MS || 3000);
const FILE = process.env.ORDER_FILE || '/tmp/gate-shop-orders.json';

export const products = [
  { slug: 'nila-tea', name: 'Nila Blend', price: 349, blurb: 'A small tin of high-grown leaf.' },
  { slug: 'joint-ease', name: 'Joint Ease Powder', price: 499, blurb: 'Herbal powder, 300 g.' },
  { slug: 'night-dip', name: 'Night Dip', price: 249, blurb: 'A quiet blend for the evening.' },
];

export function findProduct(slug) {
  return products.find((p) => p.slug === slug) || null;
}

let orders = load();

function load() {
  try {
    return new Map(Object.entries(JSON.parse(readFileSync(FILE, 'utf8'))));
  } catch {
    return new Map();
  }
}

function persist() {
  try {
    writeFileSync(FILE, JSON.stringify(Object.fromEntries(orders)));
  } catch {
    // read-only filesystem: memory only, and /api/health says so
  }
}

async function touchStore() {
  if (DB_MODE === 'fail') throw new Error('datastore unavailable');
  if (DB_MODE === 'slow') await new Promise((r) => setTimeout(r, DELAY_MS));
}

export function storeMode() {
  return { mode: DB_MODE, durable: (() => { try { writeFileSync(FILE + '.probe', 'x'); return true; } catch { return false; } })() };
}

export async function createOrder({ items }) {
  await touchStore();
  const order = {
    id: randomUUID(),
    items,
    total: items.reduce((sum, i) => sum + i.price * i.qty, 0),
    created_at: new Date().toISOString(),
    confirmed: false,
  };
  orders.set(order.id, order);
  persist();
  return order;
}

export async function getOrder(id) {
  await touchStore();
  return orders.get(id) || null;
}

export async function confirmOrder(order) {
  if (NOTIFY_MODE === 'skip') return { sent: false, reason: 'notification disabled' };
  if (NOTIFY_MODE === 'fail') throw new Error('notification service unavailable');
  // The external service is stubbed: nothing leaves the deployment.
  order.confirmed = true;
  orders.set(order.id, order);
  persist();
  return { sent: true, provider: 'stub', at: new Date().toISOString() };
}

export function notificationMode() {
  return NOTIFY_MODE;
}
