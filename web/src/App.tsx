import { useEffect, useState } from 'react';
import { fetchCatalog, type Catalog } from './api.js';
import { OrderForm } from './OrderForm.js';

export function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalog()
      .then(setCatalog)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <main>
      <h1>Place an Order</h1>
      {error && <p className="error">{error}</p>}
      {!catalog && !error && <p>Loading catalog…</p>}
      {catalog && <OrderForm catalog={catalog} />}
    </main>
  );
}
