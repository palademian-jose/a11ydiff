import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';

const route = () => window.location.hash.slice(1) || 'catalog';

export function App() {
  const [page, setPage] = useState(route);
  useEffect(() => {
    const onHash = () => setPage(route());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div className="shell">
      <Header current={page} />
      <main className="page">
        {page === 'cart' ? <CartPage /> : page === 'checkout' ? <CheckoutPage /> : <CatalogPage />}
      </main>
      <Footer />
    </div>
  );
}
