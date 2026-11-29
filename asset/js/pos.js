import { CATEGORIES, createDemoData } from './seed.js';

export { CATEGORIES };

export const STORAGE_KEY = 'mos-pos:v1';
const currency = new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' });

export function formatMoney(cents) {
  const absoluteCents = Math.abs(cents);
  const whole = Math.floor(absoluteCents / 100);
  const fraction = String(absoluteCents % 100).padStart(2, '0');
  return currency.formatToParts(cents < 0 ? -whole : whole)
    .map((part) => part.type === 'fraction' ? fraction : part.value)
    .join('');
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isNonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isDiscount(value) {
  return isNonnegativeInteger(value) && value <= 100;
}

function isProduct(product) {
  return product && text(product.id) && text(product.code) && text(product.name) &&
    CATEGORIES.includes(product.category) && isPositiveInteger(product.priceCents) &&
    isDiscount(product.discountPercent);
}

function isCustomer(customer) {
  return customer && text(customer.id) && text(customer.name) && text(customer.phone);
}

function isOrderLine(line) {
  return line && text(line.productId) && text(line.code) && text(line.name) &&
    isPositiveInteger(line.quantity) && isPositiveInteger(line.priceCents) &&
    isDiscount(line.discountPercent) && isNonnegativeInteger(line.subtotalCents) &&
    isNonnegativeInteger(line.discountCents) && isNonnegativeInteger(line.totalCents);
}

function isOrder(order) {
  return order && text(order.id) && text(order.createdAt) && Number.isFinite(Date.parse(order.createdAt)) &&
    (order.customer === null || isCustomer(order.customer)) &&
    Array.isArray(order.lines) && order.lines.length > 0 && order.lines.every(isOrderLine) &&
    isPositiveInteger(order.itemCount) && isNonnegativeInteger(order.subtotalCents) &&
    isNonnegativeInteger(order.discountCents) && isNonnegativeInteger(order.totalCents);
}

function isStoredState(state) {
  return state && state.version === 1 &&
    isPositiveInteger(state.nextProductNumber) &&
    isPositiveInteger(state.nextCustomerNumber) &&
    isPositiveInteger(state.nextOrderNumber) &&
    Array.isArray(state.products) && state.products.every(isProduct) &&
    Array.isArray(state.customers) && state.customers.every(isCustomer) &&
    Array.isArray(state.orders) && state.orders.every(isOrder);
}

function safeTotal(value) {
  if (!isNonnegativeInteger(value)) {
    throw new Error('The quantity or total is too large.');
  }
  return value;
}

export function calculateCart(products, items) {
  if (!Array.isArray(products) || !Array.isArray(items)) {
    throw new Error('The cart items are invalid.');
  }

  const productsById = new Map(products.map((product) => [product?.id, product]));
  const quantities = new Map();
  for (const item of items) {
    if (!item || !isPositiveInteger(item.quantity)) {
      throw new Error('Cart quantities must be positive whole numbers.');
    }
    const { productId, quantity } = item;
    if (!productsById.has(productId)) {
      throw new Error('A cart item is no longer on the menu.');
    }
    quantities.set(productId, safeTotal((quantities.get(productId) ?? 0) + quantity));
  }

  const lines = [];
  let subtotalCents = 0;
  let discountCents = 0;
  let itemCount = 0;
  for (const [productId, quantity] of quantities) {
    const product = productsById.get(productId);
    if (!isProduct(product)) {
      throw new Error('A cart item has an invalid price or menu entry.');
    }
    const { code, name, priceCents, discountPercent } = product;
    const lineSubtotal = safeTotal(priceCents * quantity);
    // Split off the remainder so multiplying by a percent stays in the safe integer range.
    const lineDiscount = Math.floor(lineSubtotal / 100) * discountPercent +
      Math.round((lineSubtotal % 100) * discountPercent / 100);
    lines.push({
      productId, code, name, quantity, priceCents, discountPercent,
      subtotalCents: lineSubtotal,
      discountCents: lineDiscount,
      totalCents: lineSubtotal - lineDiscount,
    });
    subtotalCents = safeTotal(subtotalCents + lineSubtotal);
    discountCents += lineDiscount;
    itemCount = safeTotal(itemCount + quantity);
  }

  return { lines, subtotalCents, discountCents, totalCents: subtotalCents - discountCents, itemCount };
}

export function summarizeOrders(orders) {
  let itemCount = 0;
  let totalCents = 0;
  let discountCents = 0;
  const soldProducts = new Map();

  for (const order of orders) {
    itemCount = safeTotal(itemCount + order.itemCount);
    totalCents = safeTotal(totalCents + order.totalCents);
    discountCents = safeTotal(discountCents + order.discountCents);
    for (const line of order.lines) {
      const product = soldProducts.get(line.productId) ?? {
        productId: line.productId, name: line.name, quantity: 0, totalCents: 0,
      };
      product.quantity += line.quantity;
      product.totalCents += line.totalCents;
      soldProducts.set(line.productId, product);
    }
  }

  const topProducts = [...soldProducts.values()].sort((first, second) =>
    second.quantity - first.quantity || second.totalCents - first.totalCents ||
    first.name.localeCompare(second.name),
  );

  return {
    orderCount: orders.length,
    itemCount,
    totalCents,
    discountCents,
    averageCents: orders.length ? Math.round(totalCents / orders.length) : 0,
    topProducts,
  };
}

function productFields(input) {
  const code = text(input.code).toUpperCase();
  const name = text(input.name);
  const { category, priceCents, discountPercent } = input;
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(code) || code.length > 24) {
    throw new Error('Enter an item code of up to 24 letters, numbers, and separating hyphens.');
  }
  if (!name || name.length > 100) {
    throw new Error('Enter an item name of up to 100 characters.');
  }
  if (!CATEGORIES.includes(category)) {
    throw new Error('Choose a menu category.');
  }
  if (!isPositiveInteger(priceCents)) {
    throw new Error('Enter a positive price with up to two decimal places.');
  }
  if (!isDiscount(discountPercent)) {
    throw new Error('Enter a whole discount percentage from 0 to 100.');
  }
  return { code, name, category, priceCents, discountPercent };
}

function customerFields(input) {
  const name = text(input.name);
  const phone = text(input.phone);
  const digitCount = phone.replace(/\D/g, '').length;
  if (!name || name.length > 80) {
    throw new Error('Enter a customer name of up to 80 characters.');
  }
  if (!/^\+?[\d ().-]+$/.test(phone) || phone.length > 30 || digitCount < 7 || digitCount > 15) {
    throw new Error('Enter a phone number containing 7 to 15 digits.');
  }
  return { name, phone };
}

function recordIndex(records, id, label) {
  const index = records.findIndex((entry) => entry.id === id);
  if (index === -1) {
    throw new Error(`${label} is no longer available.`);
  }
  return index;
}

export function createStore(storage) {
  function readState() {
    let saved;
    try {
      saved = storage.getItem(STORAGE_KEY);
    } catch {
      throw new Error('Browser storage is unavailable. Enable it and reload the page.');
    }

    if (saved === null) {
      return {
        version: 1,
        nextProductNumber: 1001,
        nextCustomerNumber: 1021,
        nextOrderNumber: 1001,
        ...createDemoData(),
      };
    }

    let state;
    try {
      state = JSON.parse(saved);
    } catch {
      throw new Error('Saved POS data could not be read.');
    }
    if (!isStoredState(state)) {
      throw new Error('Saved POS data has an unsupported format.');
    }
    return state;
  }

  function writeState(state) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      throw new Error('Changes could not be saved. Check available browser storage and try again.');
    }
  }

  return {
    read() {
      const { products, customers, orders } = readState();
      return { products, customers, orders };
    },

    saveProduct(input) {
      const state = readState();
      const fields = productFields(input);
      if (state.products.some((product) => product.code === fields.code && product.id !== input.id)) {
        throw new Error('This item code is already in use.');
      }

      const product = { id: input.id ?? `P${state.nextProductNumber++}`, ...fields };
      if (input.id == null) {
        state.products.push(product);
      } else {
        state.products[recordIndex(state.products, input.id, 'This item')] = product;
      }
      writeState(state);
      return product;
    },

    removeProduct(id) {
      const state = readState();
      state.products.splice(recordIndex(state.products, id, 'This item'), 1);
      writeState(state);
    },

    saveCustomer(input) {
      const state = readState();
      const fields = customerFields(input);
      const customer = { id: input.id ?? `C${state.nextCustomerNumber++}`, ...fields };
      if (input.id == null) {
        state.customers.push(customer);
      } else {
        state.customers[recordIndex(state.customers, input.id, 'This customer')] = customer;
      }
      writeState(state);
      return customer;
    },

    removeCustomer(id) {
      const state = readState();
      state.customers.splice(recordIndex(state.customers, id, 'This customer'), 1);
      writeState(state);
    },

    placeOrder({ items, customerId, expectedTotalCents }) {
      const state = readState();
      const cart = calculateCart(state.products, items);
      if (!cart.lines.length) {
        throw new Error('Add an item before completing the order.');
      }
      if (expectedTotalCents !== undefined && expectedTotalCents !== cart.totalCents) {
        throw new Error('The order total changed. Review the updated total and try again.');
      }

      const customer = customerId
        ? state.customers[recordIndex(state.customers, customerId, 'This customer')]
        : null;
      const order = {
        id: `O${state.nextOrderNumber++}`,
        createdAt: new Date().toISOString(),
        customer,
        ...cart,
      };
      state.orders.unshift(order);
      writeState(state);
      return order;
    },
  };
}
