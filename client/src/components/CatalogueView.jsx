import { Link } from 'react-router-dom';
import { useGetCategoriesQuery, useGetProductsQuery, resolveCategoryChain } from '../features/catalogue/catalogueApi.js';
import { useCategoryPath } from './CategoryNav.jsx';
import ProductCard from './ProductCard.jsx';

export default function CatalogueView() {
  const path = useCategoryPath();
  const { data: tree } = useGetCategoriesQuery();
  const chain = resolveCategoryChain(tree, path);
  // A category that has sub-categories shows none of its products until a series group / series is chosen
  // (every product belongs to a leaf category, so nothing becomes unreachable).
  const known = !tree || chain.length === path.split('/').filter(Boolean).length;
  const needsChoice = known && chain.length > 0 && chain[chain.length - 1].children.length > 0;
  const { data: products, isLoading, isError, error } = useGetProductsQuery(path, { skip: needsChoice });

  if (needsChoice) {
    const next = chain.length === 1 ? 'series group' : 'series';
    return (
      <>
        <h1>{chain.map((c) => c.name).join(' › ')}</h1>
        <p className="muted">Choose a {next} above to see the works.</p>
      </>
    );
  }
  if (error?.status === 404 || !known) return <p className="notice">That category doesn’t exist. <Link to="/">View everything</Link></p>;
  if (isError) return <p className="notice">Sorry, the catalogue could not be loaded.</p>;
  if (isLoading) return <p className="notice">Loading…</p>;

  return (
    <>
      <h1>{chain.length ? chain.map((c) => c.name).join(' › ') : 'All works'}</h1>
      <p className="muted">{products.length} {products.length === 1 ? 'work' : 'works'}</p>
      <div className="grid">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </>
  );
}
