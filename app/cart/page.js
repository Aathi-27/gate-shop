import { cookies } from 'next/headers';
import { products } from '../../lib/store.js';

export const dynamic = 'force-dynamic';

function readCart(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default async function CartPage() {
  const jar = await cookies();
  const items = readCart(jar.get('cart')?.value);
  const lines = items
    .map((item) => ({ ...item, product: products.find((p) => p.slug === item.slug) }))
    .filter((line) => line.product);
  const total = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0);

  return (
    <main>
      <h1>Cart</h1>
      {lines.length === 0 && <p>Empty.</p>}
      <ul>
        {lines.map((l) => (
          <li key={l.slug}>
            {l.product.name} x {l.qty} — Rs {l.product.price * l.qty}
          </li>
        ))}
      </ul>
      {lines.length > 0 && (
        <>
          <p>Total: Rs {total}</p>
          <form action="/api/checkout" method="post">
            <button type="submit">Place order</button>
          </form>
        </>
      )}
    </main>
  );
}
