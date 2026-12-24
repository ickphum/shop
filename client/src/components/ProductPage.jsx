import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useGetProductQuery } from '../features/catalogue/catalogueApi.js';
import { addItem } from '../features/cart/cartSlice.js';
import { formatPrice } from '../format.js';

const Detail = ({ label, value }) => (value ? <><dt>{label}</dt><dd>{value}</dd></> : null);

export default function ProductPage() {
  const { slug } = useParams();
  const { data: p, isLoading, error } = useGetProductQuery(slug);
  const dispatch = useDispatch();
  const isAdmin = useSelector((s) => !!s.admin.token);
  const inCart = useSelector((s) => s.cart.items.find((i) => i.id === p?.id)?.qty ?? 0);
  const [active, setActive] = useState(0);

  if (error?.status === 404) return <p className="notice">Work not found. <Link to="/">Back to the shop</Link></p>;
  if (error) return <p className="notice">Sorry, this work could not be loaded.</p>;
  if (isLoading) return <p className="notice">Loading…</p>;

  const crumbs = p.categoryPath.map((c, i) => ({ ...c, to: '/shop/' + p.categoryPath.slice(0, i + 1).map((x) => x.slug).join('/') }));
  const add = () => dispatch(addItem({ id: p.id, slug: p.slug, name: p.name, priceAud: p.priceAud, image: p.images[0] ?? null, max: p.quantity }));
  const edition = [
    p.editionSize && `Limited edition of ${p.editionSize}`,
    p.signed && 'signed',
  ].filter(Boolean).join(', ');

  return (
    <article className="product">
      <p className="crumbs">{crumbs.map((c, i) => <span key={c.slug}>{i > 0 && ' › '}<Link to={c.to}>{c.name}</Link></span>)}</p>
      <div className="product-body">
        <div className="gallery">
          <div className="main-image">{p.images[active] ? <img src={p.images[active]} alt={p.name} /> : <span className="muted">No image</span>}</div>
          {p.images.length > 1 && (
            <div className="thumbs">
              {p.images.map((src, i) => (
                <button key={src} className={i === active ? 'on' : ''} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="info">
          <h1>{p.name}</h1>
          {isAdmin && <p><Link className="admin-edit" to={`/admin/products/${p.id}`}>Edit this product</Link></p>}
          <p className="price">{formatPrice(p.priceAud)} {p.taxExcluded && <small className="muted">excl. tax</small>}</p>
          {p.shortDescription && <p className="short">{p.shortDescription}</p>}
          {p.available ? (
            <button className="primary" onClick={add} disabled={inCart >= p.quantity}>
              {inCart >= p.quantity ? 'All available copies in cart' : 'Add to cart'}
            </button>
          ) : <p className="tag-inline">Currently unavailable</p>}
          {p.available && p.quantity <= 3 && <p className="muted">Only {p.quantity} left</p>}
          {p.deliveryEstimate && <p className="muted">{p.deliveryEstimate}</p>}
          {p.description && <p className="description">{p.description}</p>}
          <dl>
            <Detail label="Medium" value={p.medium} />
            <Detail label="Process" value={p.process} />
            <Detail label="Paper size" value={p.paperDimensions} />
            <Detail label="Image size" value={p.imageDimensions} />
            <Detail label="Edition" value={edition} />
            <Detail label="Unique versions" value={p.uniqueVersions} />
            <Detail label="Prints per set" value={p.printsPerSet} />
          </dl>
        </div>
      </div>
    </article>
  );
}
