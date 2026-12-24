import { createSlice } from '@reduxjs/toolkit';

// The token lives in sessionStorage: it survives a reload but not closing the tab, and expires server-side after 8 hours.
const KEY = 'shop-admin-token';
const read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

const slice = createSlice({
  name: 'admin',
  initialState: { token: read() },
  reducers: {
    loggedIn: (s, a) => { s.token = a.payload; },
    loggedOut: (s) => { s.token = null; },
  },
});
export const { loggedIn, loggedOut } = slice.actions;
export default slice.reducer;

export function saveToken(token) {
  try { token ? sessionStorage.setItem(KEY, token) : sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}
