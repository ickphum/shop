import { useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { loggedIn, loggedOut } from '../../features/admin/adminSlice.js';
import {
  resolveCategoryChain, useAdminLoginMutation, useAdminUpdateProductMutation, useGetCategoriesQuery, useGetProductsQuery,
} from '../../features/catalogue/catalogueApi.js';
import { formatPrice } from '../../format.js';

/** All /admin/* pages sit behind one login dialogue. */
export default function Admin() {
  const token = useSelector((s) => s.admin.token);
  const dispatch = useDispatch();
  if (!token) return <Login />;
  return (
    <>
      <p className="admin-bar">
        <Link to="/admin">Admin</Link>
        <button className="link" onClick={() => dispatch(loggedOut())}>Log out</button>
      </p>
      <Routes>
        <Route index element={<ProductList />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="*" element={<p className="notice">Page not found.</p>} />
      </Routes>
    </>
  );
}

/** An eye, struck through while the password is visible. */
const EyeIcon = ({ off }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

function Login() {
  const dispatch = useDispatch();
  const [login, { isLoading, error }] = useAdminLoginMutation();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const r = await login(password);
    if (r.data) dispatch(loggedIn(r.data.token));
    else setPassword('');
  };
  return (
    <form className="admin-form login" onSubmit={submit}>
      <h2>Admin login</h2>
      <div className="field">
        <label htmlFor="admin-password">Password</label>
        <div className="password">
          <input id="admin-password" type={show ? 'text' : 'password'} value={password} autoFocus autoComplete="current-password"
            autoCapitalize="none" spellCheck={false} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label="View password" aria-pressed={show} title={show ? 'Hide password' : 'View password'}>
            <EyeIcon off={show} />
          </button>
        </div>
      </div>
      {error && <p className="error">{error.data?.error ?? 'Could not reach the server'}</p>}
      <button className="primary" disabled={isLoading || !password}>Log in</button>
    </form>
  );
}

function ProductList() {
  const { data = [], isLoading } = useGetProductsQuery('');
  const [filter, setFilter] = useState('');
  const rows = data.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));
  if (isLoading) return <p className="notice">Loading…</p>;
  return (
    <>
      <h2>Products ({data.length})</h2>
      <input className="admin-filter" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <table className="cart admin-table">
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Qty</th><th /></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td className="muted">{p.categoryPath.map((c) => c.name).join(' › ')}</td>
              <td>{formatPrice(p.priceAud)}</td>
              <td>{p.quantity}{!p.available && <span className="tag-inline"> sold out</span>}</td>
              <td><Link to={`products/${p.id}`}>Edit</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function ProductForm() {
  const { id } = useParams();
  const { data: products, isLoading } = useGetProductsQuery('');
  const { data: tree } = useGetCategoriesQuery();
  const product = products?.find((p) => String(p.id) === id);
  if (isLoading || !tree) return <p className="notice">Loading…</p>;
  if (!product) return <p className="notice">Product not found. <Link to="/admin">Back to the list</Link></p>;
  return <Editor key={product.id} product={product} tree={tree} />;
}

function Editor({ product, tree }) {
  const navigate = useNavigate();
  const [update, { isLoading, error }] = useAdminUpdateProductMutation();
  const chain = resolveCategoryChain(tree, product.categoryPath.map((c) => c.slug).join('/'));
  const [f, setF] = useState({
    name: product.name, priceAud: String(product.priceAud), quantity: String(product.quantity),
    sectionId: chain[0]?.id ?? '', groupId: chain[1]?.id ?? '', seriesId: chain[2]?.id ?? '',
  });
  const [saved, setSaved] = useState(false);
  const set = (k) => (e) => { setSaved(false); setF((o) => ({ ...o, [k]: e.target.value })); };

  const section = tree.find((c) => c.id === Number(f.sectionId));
  const groups = section?.children ?? [];
  const group = groups.find((c) => c.id === Number(f.groupId));
  const series = group?.children ?? [];
  const pick = (level) => (e) => { // changing a level clears the levels below it
    setSaved(false);
    setF((o) => ({ ...o, [level]: e.target.value, ...(level === 'sectionId' && { groupId: '', seriesId: '' }), ...(level === 'groupId' && { seriesId: '' }) }));
  };
  const categoryId = Number(f.seriesId || f.groupId || f.sectionId);

  const fieldErrors = error?.data?.errors ?? {};
  const qty = Number(f.quantity);
  const submit = async (e) => {
    e.preventDefault();
    const r = await update({ id: product.id, name: f.name, categoryId, priceAud: f.priceAud, quantity: f.quantity });
    if (r.data) setSaved(true);
  };
  const Err = ({ k }) => (fieldErrors[k] ? <span className="error">{fieldErrors[k]}</span> : null);

  return (
    <form className="admin-form" onSubmit={submit}>
      <p className="crumbs"><Link to="/admin">‹ All products</Link></p>
      <h2>Edit product #{product.id}</h2>
      <label>Name<input value={f.name} maxLength={200} onChange={set('name')} /><Err k="name" /></label>

      <label>Section
        <select value={f.sectionId} onChange={pick('sectionId')}>{tree.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </label>
      <label>Series group
        <select value={f.groupId} onChange={pick('groupId')} disabled={!groups.length}>
          <option value="">{groups.length ? '— none —' : '(none defined)'}</option>
          {groups.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label>Series
        <select value={f.seriesId} onChange={pick('seriesId')} disabled={!series.length}>
          <option value="">{series.length ? '— none —' : '(none defined)'}</option>
          {series.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <Err k="categoryId" />
      </label>

      <label>Price (AUD)<input type="number" step="0.01" min="0" value={f.priceAud} onChange={set('priceAud')} /><Err k="priceAud" /></label>
      <label>Quantity<input type="number" step="1" min="0" value={f.quantity} onChange={set('quantity')} />
        <span className="muted">{Number.isInteger(qty) && qty >= 0 ? (qty > 0 ? 'Shown as in stock' : 'Shown as sold out') : ''}</span>
        <Err k="quantity" />
      </label>

      {error && !Object.keys(fieldErrors).length && <p className="error">{error.data?.error ?? 'Save failed'}</p>}
      <div className="actions">
        <button className="primary" disabled={isLoading}>{isLoading ? 'Saving…' : 'Save'}</button>
        <button type="button" className="link" onClick={() => navigate('/admin')}>Back to list</button>
        {saved && <span className="saved">Saved</span>}
        <Link className="muted" to={`/product/${product.slug}`}>View in shop</Link>
      </div>
    </form>
  );
}
