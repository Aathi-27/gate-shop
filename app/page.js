import { products } from '../lib/store.js';

export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <main>
      <h1>Shop</h1>
      <ul>
        {products.map((p) => (
          <li key={p.slug} style={{ marginBottom: '1rem' }}>
            <a href={`/p/${p.slug}`}>{p.name}</a> — {p.blurb}
          </li>
        ))}
      </ul>
    </main>
  );
}
