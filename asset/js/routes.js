const titles = new Map([
  ['checkout', 'Checkout'],
  ['menu', 'Menu'],
  ['customers', 'Customers'],
  ['orders', 'Orders'],
  ['reports', 'Reports'],
]);

export function resolveRoute(hash) {
  const receiptPrefix = '#orders/';
  if (hash.startsWith(receiptPrefix)) {
    const encodedId = hash.slice(receiptPrefix.length);
    let receiptId = encodedId;
    try {
      receiptId = decodeURIComponent(encodedId);
    } catch {
      // A malformed bookmark can still open Orders and show the missing receipt.
    }
    return { name: 'orders', title: titles.get('orders'), receiptId: receiptId || null };
  }

  const section = hash.slice(1);
  const name = titles.has(section) ? section : 'checkout';
  return { name, title: titles.get(name), receiptId: null };
}
