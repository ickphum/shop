import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { loggedOut } from '../admin/adminSlice.js';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${base}/api`,
  prepareHeaders: (headers, { getState }) => {
    const token = getState().admin.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});
// An expired/invalid admin token (401 on an admin call) logs the admin out so the login dialogue reappears.
const baseQuery = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  if (result.error?.status === 401 && String(args.url ?? args).startsWith('/admin') && args.url !== '/admin/login') api.dispatch(loggedOut());
  return result;
};

export const catalogueApi = createApi({
  reducerPath: 'catalogueApi',
  baseQuery,
  tagTypes: ['Catalogue'],
  endpoints: (build) => ({
    getCategories: build.query({ query: () => '/categories', providesTags: ['Catalogue'] }),
    // category: slash-separated slug path, '' for everything
    getProducts: build.query({ query: (category = '') => ({ url: '/products', params: category ? { category } : {} }), providesTags: ['Catalogue'] }),
    getProduct: build.query({ query: (slug) => `/products/${encodeURIComponent(slug)}`, providesTags: ['Catalogue'] }),
    adminLogin: build.mutation({ query: (password) => ({ url: '/admin/login', method: 'POST', body: { password } }) }),
    adminUpdateProduct: build.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/products/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Catalogue'],
    }),
  }),
});

export const {
  useGetCategoriesQuery, useGetProductsQuery, useGetProductQuery, useAdminLoginMutation, useAdminUpdateProductMutation,
} = catalogueApi;

/** Walk the category tree along a slug path; returns the chain of matching nodes (may be shorter than the path). */
export function resolveCategoryChain(tree = [], path = '') {
  const chain = [];
  let level = tree;
  for (const slug of path.split('/').filter(Boolean)) {
    const node = level.find((c) => c.slug === slug);
    if (!node) break;
    chain.push(node);
    level = node.children;
  }
  return chain;
}
