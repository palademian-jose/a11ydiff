import { useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { PRODUCTS } from '../data';

const TAGS = ['All', ...new Set(PRODUCTS.map((p) => p.tag))];

export function CatalogPage() {
  const [tag, setTag] = useState('All');
  const shown = PRODUCTS.filter((p) => tag === 'All' || p.tag === tag);

  return (
    <div className="catalog">
      <section className="intro">
        <h1>Catalog</h1>
        <p className="lede">Useful things, made to last.</p>
      </section>
      <section className="filters">
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          {TAGS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <span className="count">{shown.length} products</span>
      </section>
      <div className="grid">
        {shown.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}
