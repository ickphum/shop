import { Link, Route, Routes } from 'react-router-dom';
import { useSelector } from 'react-redux';
import CategoryNav from './components/CategoryNav.jsx';
import CatalogueView from './components/CatalogueView.jsx';
import ProductPage from './components/ProductPage.jsx';
import CartPage from './components/CartPage.jsx';
import Admin from './components/admin/Admin.jsx';
import { selectCartCount } from './features/cart/cartSlice.js';

export const SITE_NAME = 'Print Shop'; // TODO: set the real shop name

export default function App() {
  const count = useSelector(selectCartCount);
  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">{SITE_NAME}</Link>
        <Link to="/cart" className="cart-link">Cart{count > 0 && <span className="badge">{count}</span>}</Link>
      </header>
      <CategoryNav />
      <main>
        <Routes>
          <Route path="/" element={<CatalogueView />} />
          <Route path="/shop/*" element={<CatalogueView />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<p className="notice">Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
