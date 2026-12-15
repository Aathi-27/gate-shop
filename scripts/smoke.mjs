// Read-only smoke suite over the shop's real flows. Runs against any base URL:
//   node scripts/smoke.mjs https://some-deployment.example
// Exit 0 when every assertion holds, 1 when one fails. It never pays, never emails, and creates at most
// one order per run, which is the flow the shop exists for.
const BASE = new URL(process.argv[2] || 'http://localhost:3000').origin;

let failed = 0;
const results = [];

function check(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ` :: ${detail}`}`);
}

async function get(path, headers = {}) {
  const response = await fetch(BASE + path, { headers, redirect: 'manual' });
  return { status: response.status, text: await response.text(), headers: response.headers };
}

async function post(path, body, headers = {}) {
  const response = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    redirect: 'manual',
  });
  return { status: response.status, text: await response.text(), headers: response.headers };
}

// 1. Pages a customer sees.
const home = await get('/');
check('GET / is 200', home.status === 200, `status ${home.status}`);
check('GET / lists a product', home.text.includes('Nila Tea'));

const detail = await get('/p/nila-tea');
check('GET /p/nila-tea is 200', detail.status === 200, `status ${detail.status}`);
check('product page shows a price', /\d{3}/.test(detail.text));

const missing = await get('/p/not-a-real-product');
check('unknown product is 404', missing.status === 404, `status ${missing.status}`);

const cartPage = await get('/cart');
check('GET /cart is 200', cartPage.status === 200, `status ${cartPage.status}`);

// 2. The cart, then an order through the datastore, then the confirmation through the stub notifier.
const added = await post('/api/cart', { slug: 'nila-tea', qty: 1 });
check('POST /api/cart is 200', added.status === 200, `status ${added.status}`);
const cookie = (added.headers.get('set-cookie') || '').split(';')[0];
check('POST /api/cart sets a cart cookie', cookie.startsWith('cart='), cookie || 'no set-cookie');

const cartJson = await get('/api/cart', cookie ? { cookie } : {});
let items = [];
try { items = JSON.parse(cartJson.text).items || []; } catch { /* handled below */ }
check('GET /api/cart returns the item', items.length === 1 && items[0].slug === 'nila-tea', cartJson.text.slice(0, 120));

const checkout = await post('/api/checkout', {}, cookie ? { cookie } : {});
let order = {};
try { order = JSON.parse(checkout.text); } catch { /* handled below */ }
check('POST /api/checkout is 200', checkout.status === 200, `status ${checkout.status} ${checkout.text.slice(0, 160)}`);
check('checkout returns an order id', Boolean(order.order_id), checkout.text.slice(0, 120));

if (order.order_id) {
  const fetched = await get(`/api/orders/${order.order_id}`);
  let stored = {};
  try { stored = JSON.parse(fetched.text); } catch { /* handled below */ }
  check('GET /api/orders/:id is 200', fetched.status === 200, `status ${fetched.status}`);
  check('the stored order is confirmed', stored.confirmed === true, fetched.text.slice(0, 120));
}

const unknownOrder = await get('/api/orders/not-a-real-order');
check('unknown order is 404', unknownOrder.status === 404, `status ${unknownOrder.status}`);

// 3. The two endpoints a gate reads.
const health = await get('/api/health');
let healthJson = {};
try { healthJson = JSON.parse(health.text); } catch { /* handled below */ }
check('GET /api/health is 200', health.status === 200, `status ${health.status}`);
check('health says ok', healthJson.ok === true, health.text.slice(0, 120));

const version = await get('/version');
let versionJson = {};
try { versionJson = JSON.parse(version.text); } catch { /* handled below */ }
check('GET /version is 200', version.status === 200, `status ${version.status}`);
check('version reports a build', typeof versionJson.build === 'string' && versionJson.build.length > 0, version.text.slice(0, 120));

console.log(`\n${results.length - failed}/${results.length} assertions passed against ${BASE}`);
process.exitCode = failed ? 1 : 0;
