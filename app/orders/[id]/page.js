import { notFound } from 'next/navigation';
import { getOrder } from '../../../lib/store.js';

export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }) {
  const { id } = await params;
  let order;
  try {
    order = await getOrder(id);
  } catch {
    return (
      <main>
        <h1>Order</h1>
        <p>The datastore could not be reached. Nothing was confirmed.</p>
      </main>
    );
  }
  if (!order) notFound();

  return (
    <main>
      <h1>Thank you</h1>
      <p>Order {order.id}</p>
      <p>Total: Rs {order.total}</p>
      <p>{order.confirmed ? 'Confirmation sent.' : 'Confirmation not sent.'}</p>
    </main>
  );
}
