import { useState } from 'react';
import { createOrder, type Catalog, type Order, type ShippingAddress } from './api.js';

interface ItemRow {
  productId: string;
  quantity: number;
}

const emptyAddress: ShippingAddress = {
  line1: '350 Fifth Avenue',
  city: 'New York',
  postalCode: '10118',
  country: 'USA',
};

function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function OrderForm({ catalog }: { catalog: Catalog }) {
  const [customerId, setCustomerId] = useState(catalog.customers[0]?.id ?? '');
  const [address, setAddress] = useState<ShippingAddress>(emptyAddress);
  const [items, setItems] = useState<ItemRow[]>([
    { productId: catalog.products[0]?.id ?? '', quantity: 1 },
  ]);
  const [creditCardNumber, setCreditCardNumber] = useState('4242424242424242');

  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<ItemRow>) {
    setItems((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addItem() {
    setItems((current) => [...current, { productId: catalog.products[0]?.id ?? '', quantity: 1 }]);
  }

  function removeItem(index: number) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setOrder(null);
    try {
      const created = await createOrder({
        customerId,
        shippingAddress: address,
        items,
        creditCardNumber,
      });
      setOrder(created);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit}>
        <label>
          Customer
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {catalog.customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend>Shipping address</legend>
          <input
            value={address.line1}
            placeholder="Street"
            onChange={(e) => setAddress({ ...address, line1: e.target.value })}
          />
          <input
            value={address.city}
            placeholder="City"
            onChange={(e) => setAddress({ ...address, city: e.target.value })}
          />
          <input
            value={address.postalCode}
            placeholder="Postal code"
            onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
          />
          <input
            value={address.country}
            placeholder="Country"
            onChange={(e) => setAddress({ ...address, country: e.target.value })}
          />
        </fieldset>

        <fieldset>
          <legend>Items</legend>
          {items.map((item, index) => (
            <div className="item-row" key={index}>
              <select
                value={item.productId}
                onChange={(e) => updateItem(index, { productId: e.target.value })}
              >
                {catalog.products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} — {formatMoney(product.priceCents)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) => updateItem(index, { quantity: Number(e.target.value) })}
              />
              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(index)}>
                  Remove
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={addItem}>
            Add item
          </button>
        </fieldset>

        <label>
          Credit card number
          <input value={creditCardNumber} onChange={(e) => setCreditCardNumber(e.target.value)} />
          <small>Use 4000000000000002 to simulate a declined payment.</small>
        </label>

        <button type="submit" disabled={submitting}>
          {submitting ? 'Placing order…' : 'Place order'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {order && (
        <section className="result">
          <h2>Order {order.status}</h2>
          <p>Order ID: {order.id}</p>
          <p>Fulfilled from: {order.warehouse.name}</p>
          <p>Total: {formatMoney(order.totalCents)}</p>
          <ul>
            {order.items.map((item) => (
              <li key={item.productId}>
                {item.quantity} × {item.name} ({formatMoney(item.unitPriceCents)})
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
