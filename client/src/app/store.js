import { configureStore } from '@reduxjs/toolkit';
import { catalogueApi } from '../features/catalogue/catalogueApi.js';
import adminReducer, { saveToken } from '../features/admin/adminSlice.js';
import cartReducer, { loadCart, saveCart } from '../features/cart/cartSlice.js';

export const store = configureStore({
  reducer: {
    [catalogueApi.reducerPath]: catalogueApi.reducer,
    cart: cartReducer,
    admin: adminReducer,
  },
  preloadedState: { cart: loadCart() },
  middleware: (gdm) => gdm().concat(catalogueApi.middleware),
});

store.subscribe(() => { saveCart(store.getState().cart); saveToken(store.getState().admin.token); });
