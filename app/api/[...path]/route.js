// Every HTTP flow the shop has, in one file, so the smoke suite has real endpoints to drive.
//   GET  /api/health        liveness plus which dependency modes this instance is running
//   GET  /api/cart          the cart from the cookie
//   POST /api/cart          add {slug, qty} as JSON or form data
//   POST /api/checkout      create the order, then confirm it through the stub notifier
//   GET  /api/orders/:id    the order
import { cookies } from 'next/headers';
import {
  findProduct,
  createOrder,
  getOrder,
  confirmOrder,
  storeMode,
  notificationMode,
} from '../../../lib/store.js';

export const dynamic = 'force-dynamic';

function readCart(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function body(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  const form = await request.formData();
  return Object.fromEntries(form.entries());
}

function wantsHtml(request) {
  const type = request.headers.get('content-type') || '';
  return type.includes('form') && !type.includes('json');
}

function json(data, init) {
  return Response.json(data, init);
}

export async function GET(request, { params }) {
  const { path } = await params;
  const route = (path || []).join('/');

  if (route === 'health') {
    return json({ ok: true, uptime_s: Math.round(process.uptime()), store: storeMode(), notify: notificationMode() });
  }

  if (route === 'cart') {
    const jar = await cookies();
    return json({ items: readCart(jar.get('cart')?.value) });
  }

  if (route.startsWith('orders/')) {
    const id = route.slice('orders/'.length);
    try {
      const order = await getOrder(id);
      if (!order) return json({ error: 'not found' }, { status: 404 });
      return json(order);
    } catch (error) {
      return json({ error: String(error.message || error) }, { status: 503 });
    }
  }

  return json({ error: 'not found' }, { status: 404 });
}

export async function POST(request, { params }) {
  const { path } = await params;
  const route = (path || []).join('/');
  const data = await body(request);

  if (route === 'cart') {
    const product = findProduct(String(data.slug || ''));
    if (!product) return json({ error: 'unknown product' }, { status: 400 });
    const qty = Math.max(1, Number(data.qty || 1));
    const jar = await cookies();
    const items = readCart(jar.get('cart')?.value);
    const existing = items.find((i) => i.slug === product.slug);
    if (existing) existing.qty += qty;
    else items.push({ slug: product.slug, qty });
    const encoded = JSON.stringify(items);
    jar.set('cart', encoded, { path: '/', httpOnly: false, sameSite: 'lax' });
    if (wantsHtml(request)) {
      return new Response(null, { status: 303, headers: { location: '/cart', 'set-cookie': `cart=${encodeURIComponent(encoded)}; Path=/; SameSite=Lax` } });
    }
    return json({ items });
  }

  if (route === 'checkout') {
    const jar = await cookies();
    const items = readCart(jar.get('cart')?.value)
      .map((i) => ({ ...i, product: findProduct(i.slug) }))
      .filter((i) => i.product)
      .map((i) => ({ slug: i.slug, qty: i.qty, price: i.product.price }));

    if (items.length === 0) return json({ error: 'cart is empty' }, { status: 400 });

    let order;
    try {
      order = await createOrder({ items });
    } catch (error) {
      return json({ error: 'datastore unavailable', detail: String(error.message || error) }, { status: 503 });
    }

    let confirmation;
    try {
      confirmation = await confirmOrder(order);
    } catch (error) {
      return json({ order_id: order.id, total: order.total, confirmed: false, error: 'notification failed', detail: String(error.message || error) }, { status: 502 });
    }

    if (wantsHtml(request)) {
      return new Response(null, { status: 303, headers: { location: `/orders/${order.id}` } });
    }
    return json({ order_id: order.id, total: order.total, confirmed: confirmation.sent });
  }

  return json({ error: 'not found' }, { status: 404 });
}
