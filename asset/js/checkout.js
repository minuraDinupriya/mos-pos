import { CATEGORIES, calculateCart, formatMoney } from './pos.js';

const PAGE_SIZE = 12;
const categoryImages = {
  Burgers: 'f2.png',
  Submarines: 'f8.png',
  Fries: 'f5.png',
  Pasta: 'f4.png',
  Chicken: 'chicken.png',
  Beverages: 'beverages.png',
};

function productImage(product) {
  if (product.category === 'Burgers' && product.name.includes('Chicken')) return 'f7.png';
  if (product.category === 'Burgers' && product.name.includes('Paneer')) return 'f8.png';
  if (product.category === 'Pasta' && /bake|ravioli/i.test(product.name)) return 'f9.png';
  return categoryImages[product.category];
}

function element(tag, properties = {}) {
  return Object.assign(document.createElement(tag), properties);
}

function emptyState(title, description, className) {
  const state = element('div', { className });
  state.append(element('strong', { textContent: title }), element('p', { textContent: description }));
  return state;
}

function cartItems(cart) {
  return [...cart].map(([productId, quantity]) => ({ productId, quantity }));
}

function itemCount(count) {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function createCheckoutView(store) {
  let cart = new Map();
  let customerId = '';
  let category = '';
  let query = '';
  let page = 1;

  return function renderCheckout(root) {
    let { products, customers } = store.read();
    const checkoutTemplate = document.querySelector('#checkout-view');
    const cardTemplate = document.querySelector('#product-card');
    root.append(checkoutTemplate.content.cloneNode(true));

    const find = (selector) => root.querySelector(selector);
    const search = find('[data-menu-search]');
    const categoryList = find('[data-categories]');
    const grid = find('[data-products]');
    const orderLines = find('[data-cart-lines]');
    const checkoutStatus = find('[data-checkout-status]');
    const announce = find('[data-cart-announcement]');
    const customerSelect = find('[data-customer]');
    const placeOrder = find('[data-complete]');
    const cartJump = find('[data-cart-jump]');
    const cartHeading = find('#cart-heading');
    const previous = find('[data-previous]');
    const next = find('[data-next]');
    const productQuantities = new Map();
    const cartJumpSummary = element('span', { className: 'cart-jump-summary', hidden: true });
    cartJump.replaceChildren(element('span', { textContent: 'View order' }), ' ', cartJumpSummary);

    function setStatus(message = '', { error = false, receiptId } = {}) {
      checkoutStatus.textContent = message;
      checkoutStatus.dataset.error = String(error);
      if (receiptId) {
        checkoutStatus.append(
          element('br'),
          element('a', { href: `#orders/${encodeURIComponent(receiptId)}`, textContent: 'View receipt' }),
        );
      }
    }

    function reconcileDraft() {
      const productIds = new Set(products.map((product) => product.id));
      for (const id of cart.keys()) {
        if (!productIds.has(id)) cart.delete(id);
      }
      if (!customers.some((customer) => customer.id === customerId)) customerId = '';
    }

    function renderCustomers() {
      customerSelect.replaceChildren(
        new Option('Walk-in customer', ''),
        ...customers.map((customer) => new Option(`${customer.name} (${customer.id})`, customer.id)),
      );
      customerSelect.value = customerId;
    }

    function updateProductQuantities() {
      for (const [id, indicator] of productQuantities) {
        const quantity = cart.get(id) ?? 0;
        indicator.textContent = quantity ? `${quantity} in order` : '';
        indicator.hidden = quantity === 0;
      }
    }

    function renderProducts({ transition = false } = {}) {
      const term = query.trim().toLowerCase();
      const matches = products.filter((product) =>
        (!category || product.category === category) &&
        (product.name.toLowerCase().includes(term) || product.code.toLowerCase().includes(term)),
      );
      const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
      page = Math.min(page, pages);
      find('[data-menu-count]').textContent = itemCount(matches.length);
      find('[data-pagination]').hidden = pages === 1;
      find('[data-page]').textContent = `Page ${page} of ${pages}`;
      previous.disabled = page === 1;
      next.disabled = page === pages;

      productQuantities.clear();
      const cards = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((product) => {
        const card = cardTemplate.content.cloneNode(true);
        const picture = card.querySelector('.product-image');
        const image = picture.querySelector('img');
        const quantity = element('span', { className: 'product-quantity', hidden: true });
        quantity.dataset.productQuantity = '';
        picture.append(quantity);
        productQuantities.set(product.id, quantity);
        picture.dataset.category = product.category;
        image.src = new URL(`../images/${productImage(product)}`, import.meta.url).href;
        image.loading = 'lazy';
        card.querySelector('[data-product-name]').textContent = product.name;
        card.querySelector('[data-product-code]').textContent = `${product.code} · ${product.category}`;
        const price = calculateCart([product], [{ productId: product.id, quantity: 1 }]).totalCents;
        card.querySelector('[data-product-price]').textContent = formatMoney(price);
        if (product.discountPercent) {
          const promotion = card.querySelector('[data-promotion]');
          promotion.textContent = `${product.discountPercent}% off`;
          promotion.hidden = false;
          const original = card.querySelector('[data-original-price]');
          original.textContent = formatMoney(product.priceCents);
          original.hidden = false;
        }
        const add = card.querySelector('button');
        add.setAttribute('aria-label', `Add ${product.name} to order`);
        add.addEventListener('click', () => changeQuantity(product.id, 1));
        return card;
      });

      const emptyCatalog = emptyState(
        'No menu items found',
        products.length ? 'Try another search or category.' : 'Add your first item in Menu.',
        'panel empty-state',
      );
      grid.classList.toggle('catalog-transition', transition);
      grid.replaceChildren(...(cards.length ? cards : [emptyCatalog]));
      updateProductQuantities();
    }

    function renderCart(totals, change) {
      let nextFocus;
      const lines = totals.lines.map((line) => {
        const row = element('div', { className: 'order-line' });
        const heading = element('div', { className: 'order-line-heading' });
        heading.append(
          element('strong', { textContent: line.name }),
          element('span', { className: 'line-total', textContent: formatMoney(line.totalCents) }),
        );

        const details = element('div', { className: 'order-line-details' });
        const unitPrice = `${formatMoney(line.priceCents)} each`;
        details.append(element('small', {
          textContent: line.discountPercent ? `${unitPrice} · ${line.discountPercent}% off` : unitPrice,
        }));

        const controls = element('div', { className: 'quantity-controls' });
        const decrease = element('button', { className: 'button button-secondary quantity-button', type: 'button', textContent: '−' });
        const increase = element('button', { className: 'button button-secondary quantity-button', type: 'button', textContent: '+' });
        decrease.setAttribute('aria-label', line.quantity === 1
          ? `Remove ${line.name} from order`
          : `Decrease quantity for ${line.name}`);
        increase.setAttribute('aria-label', `Increase quantity for ${line.name}`);
        decrease.addEventListener('click', () => changeQuantity(line.productId, -1, true));
        increase.addEventListener('click', () => changeQuantity(line.productId, 1, true));
        controls.append(decrease, element('span', { textContent: line.quantity }), increase);
        details.append(controls);
        row.append(heading, details);

        if (change?.id === line.productId) {
          row.classList.add('order-line-changed');
          if (change.fromCart) nextFocus = change.delta > 0 ? increase : decrease;
        }
        return row;
      });

      if (!lines.length) {
        const emptyCart = emptyState('Your order is empty', 'Add an item from the menu to get started.', 'empty-state');
        const icon = element('span', { className: 'bag-icon' });
        icon.setAttribute('aria-hidden', 'true');
        emptyCart.prepend(icon);
        lines.push(emptyCart);
      }
      orderLines.replaceChildren(...lines);
      updateProductQuantities();
      find('[data-cart-count]').textContent = itemCount(totals.itemCount);
      cartJumpSummary.hidden = totals.itemCount === 0;
      cartJumpSummary.textContent = totals.itemCount
        ? `${itemCount(totals.itemCount)} · ${formatMoney(totals.totalCents)}`
        : '';
      find('[data-subtotal]').textContent = formatMoney(totals.subtotalCents);
      find('[data-discount]').textContent = `${totals.discountCents ? '−' : ''}${formatMoney(totals.discountCents)}`;
      find('[data-total]').textContent = formatMoney(totals.totalCents);
      placeOrder.disabled = totals.itemCount === 0;
      if (change?.fromCart) (nextFocus ?? cartHeading).focus({ preventScroll: true });
    }

    function changeQuantity(id, delta, fromCart = false) {
      const changed = new Map(cart);
      const quantity = (changed.get(id) ?? 0) + delta;
      if (quantity === 0) changed.delete(id);
      else changed.set(id, quantity);

      try {
        const totals = calculateCart(products, cartItems(changed));
        cart = changed;
        renderCart(totals, { id, delta, fromCart });
        setStatus();
        announce.textContent = `${itemCount(totals.itemCount)} in the current order. Total ${formatMoney(totals.totalCents)}.`;
      } catch (error) {
        setStatus(error.message, { error: true });
      }
    }

    for (const name of ['', ...CATEGORIES]) {
      const button = element('button', {
        className: 'category-button',
        textContent: name || 'All items',
        type: 'button',
      });
      button.setAttribute('aria-pressed', String(category === name));
      button.addEventListener('click', () => {
        if (category === name && page === 1) return;
        category = name;
        page = 1;
        for (const option of categoryList.children) {
          option.setAttribute('aria-pressed', String(option === button));
        }
        renderProducts({ transition: true });
      });
      categoryList.append(button);
    }

    function changePage(delta) {
      page += delta;
      renderProducts({ transition: true });
      grid.querySelector('.add-button')?.focus({ preventScroll: true });
      grid.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    search.value = query;
    search.addEventListener('input', () => {
      query = search.value;
      page = 1;
      renderProducts();
    });
    previous.addEventListener('click', () => changePage(-1));
    next.addEventListener('click', () => changePage(1));
    customerSelect.addEventListener('change', () => { customerId = customerSelect.value; });
    cartJump.addEventListener('click', () => cartHeading.focus());

    placeOrder.addEventListener('click', () => {
      try {
        const items = cartItems(cart);
        const { totalCents } = calculateCart(products, items);
        const order = store.placeOrder({ items, customerId, expectedTotalCents: totalCents });
        cart.clear();
        customerId = '';
        customerSelect.value = '';
        renderCart(calculateCart(products, []));
        setStatus(`Order ${order.id} saved · ${formatMoney(order.totalCents)}`, { receiptId: order.id });
        checkoutStatus.querySelector('a').focus();
      } catch (error) {
        setStatus(error.message, { error: true });
        try {
          ({ products, customers } = store.read());
          reconcileDraft();
          renderProducts();
          renderCustomers();
          renderCart(calculateCart(products, cartItems(cart)));
        } catch {
          // Keep the previous draft visible when saved data cannot be read.
        }
      }
    });

    reconcileDraft();
    renderProducts();
    renderCustomers();
    renderCart(calculateCart(products, cartItems(cart)));
  };
}
