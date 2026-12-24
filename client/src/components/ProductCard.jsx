import { Link } from 'react-router-dom';
import { formatPrice } from '../format.js';

export default function ProductCard({ product: p }) {
  return (
    <Link to={`/product/${p.slug}`} className={`card${p.available ? '' : ' sold'}`}>
      <div className="thumb">
        {p.images[0] ? <img src={p.images[0]} alt={p.name} loading="lazy" /> : <span className="muted">No image</span>}
        {!p.available && <span className="tag">Sold out</span>}
      </div>
      <h3>{p.name}</h3>
      <p>{formatPrice(p.priceAud)}</p>
    </Link>
  );
}
