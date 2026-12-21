import { PIXEL, type Product } from '../data';
import { IconButton } from './IconButton';

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card">
      <img className="thumb" src={PIXEL} />
      <div className="card-body">
        <h3>{product.name}</h3>
        <span className="tag">{product.tag}</span>
        <p className="price">${product.price}</p>
        {product.stock === 0 && <p className="sold-out">Sold out</p>}
      </div>
      <div className="card-actions">
        <button type="button" className="button" disabled={product.stock === 0}>
          Add to cart
        </button>
        <IconButton icon="heart" label={'Save ' + product.name} />
      </div>
    </article>
  );
}
