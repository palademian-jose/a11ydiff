import { IconButton } from '../components/IconButton';
import { PIXEL, PRODUCTS } from '../data';

export function CartPage() {
  const lines = PRODUCTS.slice(0, 3);
  const total = lines.reduce((n, p) => n + p.price, 0);

  return (
    <div className="cart">
      <h1>Your cart</h1>
      <div className="lines">
        {lines.map((p) => (
          <div className="line" key={p.id}>
            <img src={PIXEL} width="40" height="40" alt={p.name} />
            <span className="line-name">{p.name}</span>
            <input className="quantity" type="number" defaultValue={1} />
            <span className="price">${p.price}</span>
            <IconButton icon="trash" />
          </div>
        ))}
      </div>
      <aside className="summary">
        <h2>Summary</h2>
        <div className="total">
          <span>Total</span>
          <strong>${total}</strong>
        </div>
        <p className="muted">Shipping is added at checkout.</p>
        <a className="button" href="#checkout">
          Check out
        </a>
      </aside>
    </div>
  );
}
