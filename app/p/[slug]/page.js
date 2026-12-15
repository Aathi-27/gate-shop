import { notFound } from 'next/navigation';
import { findProduct } from '../../../lib/store.js';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) notFound();

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{product.blurb}</p>
      <p>Rs {product.price}</p>
      <form action="/api/cart" method="post">
        <input type="hidden" name="slug" value={product.slug} />
        <input type="hidden" name="qty" value="1" />
        <button type="submit">Add to cart</button>
      </form>
    </main>
  );
}
