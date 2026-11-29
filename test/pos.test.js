import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES, STORAGE_KEY, calculateCart, createStore, formatMoney, summarizeOrders } from '../asset/js/pos.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

const menuItem = {
  code: 'B2001',
  name: 'Chili Burger',
  category: 'Burgers',
  priceCents: 99,
  discountPercent: 15,
};

const customer = { name: '  Kim Perera  ', phone: '  +94 77 123 4567  ' };

test('money formatting retains exact cents across the supported integer range', () => {
  assert.match(formatMoney(0), /^LKR\s0\.00$/);
  assert.match(formatMoney(1), /^LKR\s0\.01$/);
  assert.match(formatMoney(Number.MAX_SAFE_INTEGER), /90,071,992,547,409\.91$/);
});

test('a new store loads the original menu and customers without sharing mutable seed records', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const { products, customers, orders } = store.read();

  assert.equal(products.length, 46);
  assert.deepEqual([...new Set(products.map((product) => product.category))], CATEGORIES);
  assert.equal(customers.length, 20);
  assert.deepEqual(orders, []);
  assert.equal(storage.getItem(STORAGE_KEY), null);

  products[0].name = 'Changed outside the store';
  assert.equal(store.read().products[0].name, 'Classic Burger (Large)');
});

test('menu changes persist across store instances and preserve the original record ID on edit', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const product = store.saveProduct({ ...menuItem, code: ' b2001 ', name: ' Chili Burger ' });
  const otherTab = createStore(storage);

  assert.deepEqual(product, { id: product.id, ...menuItem });
  assert.deepEqual(otherTab.read().products.at(-1), product);
  assert.throws(() => otherTab.saveProduct({ ...menuItem, code: 'b2001' }), /already in use/);

  const updated = otherTab.saveProduct({ ...product, code: 'B2002', priceCents: 250 });
  assert.deepEqual(updated, { ...product, code: 'B2002', priceCents: 250 });
  assert.deepEqual(store.read().products.at(-1), updated);

  store.removeProduct(product.id);
  assert.equal(otherTab.read().products.some((item) => item.id === product.id), false);
  assert.throws(() => otherTab.saveProduct(updated), /no longer available/);
});

test('invalid menu and customer inputs leave the store untouched', () => {
  const storage = memoryStorage();
  const store = createStore(storage);

  assert.throws(() => store.saveProduct({ ...menuItem, code: 'B 2001' }), /item code/);
  assert.throws(() => store.saveProduct({ ...menuItem, name: ' ' }), /item name/);
  assert.throws(() => store.saveProduct({ ...menuItem, category: 'Unavailable' }), /menu category/);
  assert.throws(() => store.saveProduct({ ...menuItem, priceCents: 0 }), /positive price/);
  assert.throws(() => store.saveProduct({ ...menuItem, priceCents: 3.5 }), /positive price/);
  assert.throws(() => store.saveProduct({ ...menuItem, discountPercent: 101 }), /discount percentage/);
  assert.throws(() => store.saveCustomer({ ...customer, name: '   ' }), /customer name/);
  assert.throws(() => store.saveCustomer({ ...customer, phone: 'call 1234567' }), /phone number/);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test('customer IDs remain unique when records are deleted and tabs write their own updates', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const otherTab = createStore(storage);
  const first = store.saveCustomer(customer);
  const second = otherTab.saveCustomer({ ...customer, name: 'Jamie Perera' });
  store.removeCustomer(first.id);
  const third = otherTab.saveCustomer({ ...customer, name: 'Sam Perera' });

  assert.deepEqual(first, { id: 'C1021', name: 'Kim Perera', phone: '+94 77 123 4567' });
  assert.deepEqual([first.id, second.id, third.id], ['C1021', 'C1022', 'C1023']);
  assert.deepEqual(store.read().customers.slice(-2), [second, third]);
  assert.throws(() => otherTab.saveCustomer(first), /no longer available/);
});

test('cart combines repeat additions and rounds a discount once per order line', () => {
  const product = { id: 'sample', ...menuItem };
  const result = calculateCart([product], [
    { productId: product.id, quantity: 2 },
    { productId: product.id, quantity: 1 },
  ]);

  assert.deepEqual(result, {
    lines: [{
      productId: product.id,
      code: product.code,
      name: product.name,
      quantity: 3,
      priceCents: 99,
      discountPercent: 15,
      subtotalCents: 297,
      discountCents: 45,
      totalCents: 252,
    }],
    subtotalCents: 297,
    discountCents: 45,
    totalCents: 252,
    itemCount: 3,
  });
});

test('cart rejects removed products, invalid quantities, and unsafe totals', () => {
  const product = { id: 'sample', ...menuItem };
  assert.throws(() => calculateCart([], [{ productId: product.id, quantity: 1 }]), /no longer on the menu/);
  for (const quantity of [0, -1, 1.5, '1']) {
    assert.throws(() => calculateCart([product], [{ productId: product.id, quantity }]), /positive whole numbers/);
  }
  assert.throws(() => calculateCart([product], [
    { productId: product.id, quantity: Number.MAX_SAFE_INTEGER },
  ]), /too large/);
  assert.deepEqual(calculateCart([product], []), {
    lines: [], subtotalCents: 0, discountCents: 0, totalCents: 0, itemCount: 0,
  });
});

test('checkout saves immutable receipts for walk-ins and returning customers', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const product = store.saveProduct(menuItem);
  const savedCustomer = store.saveCustomer(customer);
  const items = [{ productId: product.id, quantity: 3 }];
  const customerOrder = store.placeOrder({ items, customerId: savedCustomer.id });

  store.saveProduct({ ...product, name: 'New Burger', priceCents: 500 });
  store.saveCustomer({ ...savedCustomer, name: 'Changed customer' });
  const walkInOrder = store.placeOrder({ items });
  store.removeProduct(product.id);
  store.removeCustomer(savedCustomer.id);

  assert.equal(customerOrder.id, 'O1001');
  assert.equal(customerOrder.lines[0].name, menuItem.name);
  assert.equal(customerOrder.totalCents, 252);
  assert.deepEqual(customerOrder.customer, savedCustomer);
  assert.equal(walkInOrder.id, 'O1002');
  assert.equal(walkInOrder.customer, null);
  assert.equal(walkInOrder.lines[0].name, 'New Burger');
  assert.equal(walkInOrder.totalCents, 1275);
  assert.deepEqual(createStore(storage).read().orders, [walkInOrder, customerOrder]);
});

test('empty checkout and stale customer or product choices leave order history unchanged', () => {
  const store = createStore(memoryStorage());
  const product = store.read().products[0];
  const items = [{ productId: product.id, quantity: 1 }];

  assert.throws(() => store.placeOrder({ items: [] }), /add an item/i);
  assert.throws(() => store.placeOrder({ items, customerId: 'missing' }), /customer is no longer available/);
  store.removeProduct(product.id);
  assert.throws(() => store.placeOrder({ items }), /no longer on the menu/);
  assert.deepEqual(store.read().orders, []);
});

test('checkout requires renewed confirmation when the saved menu changes the displayed total', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const product = store.read().products[0];
  const items = [{ productId: product.id, quantity: 1 }];
  createStore(storage).saveProduct({ ...product, priceCents: product.priceCents + 100 });

  assert.throws(() => store.placeOrder({ items, expectedTotalCents: product.priceCents }), /total changed/);
  assert.deepEqual(store.read().orders, []);
  const order = store.placeOrder({ items, expectedTotalCents: product.priceCents + 100 });
  assert.equal(order.id, 'O1001');
  assert.equal(order.totalCents, product.priceCents + 100);
});

test('sales reports use the saved discounted totals and group by product identity', () => {
  const store = createStore(memoryStorage());
  const product = store.saveProduct(menuItem);
  const secondProduct = store.saveProduct({ ...menuItem, code: 'DRINK', name: 'Drink', priceCents: 200 });

  store.placeOrder({ items: [{ productId: product.id, quantity: 2 }] });
  store.saveProduct({ ...product, name: 'Chili Special', code: 'SPECIAL' });
  store.placeOrder({ items: [
    { productId: product.id, quantity: 1 },
    { productId: secondProduct.id, quantity: 1 },
  ] });

  assert.deepEqual(summarizeOrders(store.read().orders), {
    orderCount: 2,
    itemCount: 4,
    totalCents: 422,
    discountCents: 75,
    averageCents: 211,
    topProducts: [
      { productId: product.id, name: 'Chili Special', quantity: 3, totalCents: 252 },
      { productId: secondProduct.id, name: 'Drink', quantity: 1, totalCents: 170 },
    ],
  });
  assert.deepEqual(summarizeOrders([]), {
    orderCount: 0, itemCount: 0, totalCents: 0, discountCents: 0, averageCents: 0, topProducts: [],
  });
});

test('failed saves and unreadable storage are surfaced without replacing saved data', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  storage.setItem = () => { throw new Error('QuotaExceededError'); };

  assert.throws(() => store.placeOrder({ items: [{ productId: 'B1001', quantity: 1 }] }), /could not be saved/);
  assert.deepEqual(store.read().orders, []);
  assert.throws(() => createStore({ getItem() { throw new Error('SecurityError'); } }).read(), /storage is unavailable/);
});

test('the store preserves invalid saved data and reports the issue before making changes', () => {
  const storage = memoryStorage();
  const store = createStore(storage);

  const malformed = '{invalid}';
  storage.setItem(STORAGE_KEY, malformed);
  assert.throws(() => store.saveProduct(menuItem), /could not be read/);
  assert.equal(storage.getItem(STORAGE_KEY), malformed);

  const unsupported = JSON.stringify({ version: 2, products: [], customers: [], orders: [] });
  storage.setItem(STORAGE_KEY, unsupported);
  assert.throws(() => store.read(), /unsupported format/);
  assert.equal(storage.getItem(STORAGE_KEY), unsupported);
});
