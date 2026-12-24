const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
export const formatPrice = (n) => money.format(n);
