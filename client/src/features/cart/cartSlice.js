import { createSlice } from '@reduxjs/toolkit';

const KEY = 'shop.cart.v1';

export const loadCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.items)) return saved;
  } catch { /* ignore corrupt storage */ }
  return { items: [] };
};
export const saveCart = (cart) => {
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* storage full/blocked */ }
};

// Items are snapshots ({id, slug, name, priceAud, image, max, qty}); prices must be re-validated server-side at checkout.
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: {
    addItem(state, { payload }) {
      const existing = state.items.find((i) => i.id === payload.id);
      const max = Math.max(1, payload.max ?? 1);
      if (existing) existing.qty = Math.min(existing.qty + 1, max);
      else state.items.push({ ...payload, max, qty: 1 });
    },
    setQty(state, { payload: { id, qty } }) {
      const item = state.items.find((i) => i.id === id);
      if (item) item.qty = Math.min(Math.max(1, qty), item.max);
    },
    removeItem(state, { payload: id }) {
      state.items = state.items.filter((i) => i.id !== id);
    },
    clearCart(state) { state.items = []; },
  },
});

export const { addItem, setQty, removeItem, clearCart } = cartSlice.actions;
export const selectCartCount = (s) => s.cart.items.reduce((n, i) => n + i.qty, 0);
export const selectCartTotal = (s) => s.cart.items.reduce((n, i) => n + i.qty * i.priceAud, 0);
export default cartSlice.reducer;
