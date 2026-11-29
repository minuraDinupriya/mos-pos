import { CATEGORIES, formatMoney, summarizeOrders } from './pos.js';

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, variant = 'secondary') {
  const control = element('button', `button button-${variant}`, label);
  control.type = 'button';
  return control;
}

function heading(title, description) {
  const header = element('header', 'view-heading management-heading');
  const copy = element('div');
  const titleNode = element('h1', '', title);
  titleNode.tabIndex = -1;
  copy.append(titleNode, element('p', '', description));
  header.append(copy);
  return header;
}

function emptyState(message, linkLabel, href) {
  const state = element('div', 'empty-state management-empty');
  state.append(element('p', '', message));
  if (href) {
    const link = element('a', 'button button-secondary', linkLabel);
    link.href = href;
    state.append(link);
  }
  return state;
}

function table(label, columns, rows) {
  const scroll = element('div', 'table-scroll management-table-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', label);

  const dataTable = element('table', 'data-table management-table');
  const header = dataTable.createTHead().insertRow();
  for (const name of columns) {
    const cell = element('th', '', name);
    cell.scope = 'col';
    header.append(cell);
  }

  const body = dataTable.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().append(value);
  }
  scroll.append(dataTable);
  return scroll;
}

function field(label, control) {
  const wrapper = element('label', 'field management-field');
  wrapper.append(element('span', '', label), control);
  return wrapper;
}

function searchBox(label, placeholder) {
  const input = Object.assign(element('input'), { type: 'search', placeholder });
  const count = element('span', 'management-count');
  count.setAttribute('role', 'status');

  const toolbar = element('div', 'management-toolbar');
  toolbar.append(field(label, input), count);
  return { toolbar, input, count };
}

function createDialog(root, title, wide = false) {
  const dialog = element('dialog', wide ? 'management-dialog management-dialog-wide' : 'management-dialog');
  const titleNode = element('h2', '', title);
  titleNode.id = 'management-dialog-title';
  dialog.setAttribute('aria-labelledby', titleNode.id);
  dialog.append(titleNode);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  root.append(dialog);
  return dialog;
}

function dialogActions(...controls) {
  const actions = element('div', 'management-dialog-actions');
  actions.append(...controls);
  return actions;
}

function closeButton(dialog, label = 'Cancel') {
  const control = button(label);
  control.addEventListener('click', () => dialog.close());
  return control;
}

function errorMessage() {
  const message = element('p', 'management-error');
  message.setAttribute('role', 'alert');
  return message;
}

function input(name, properties = {}) {
  return Object.assign(element('input'), { name, required: true, ...properties });
}

function editRecord(root, directory, record, onSave) {
  const dialog = createDialog(root, `${record ? 'Edit' : 'Add'} ${directory.singular}`);
  const form = element('form', 'management-form');
  const error = errorMessage();
  const save = button(record ? 'Save changes' : `Add ${directory.singular}`, 'primary');
  save.type = 'submit';
  form.append(directory.fields(record), error, dialogActions(closeButton(dialog), save));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let values;
    try {
      values = directory.values(new FormData(form));
      directory.save({ ...values, id: record?.id });
    } catch (cause) {
      error.textContent = cause.message;
      return;
    }
    dialog.close();
    onSave(`${values.name.trim()} ${record ? 'updated' : 'added'}.`, record?.id);
  });
  dialog.append(form);
  dialog.showModal();
}

function deleteRecord(root, directory, record, onDelete) {
  const dialog = createDialog(root, `Delete ${directory.singular}?`);
  const error = errorMessage();
  const cancel = closeButton(dialog);
  cancel.autofocus = true;
  const confirm = button(`Delete ${directory.singular}`, 'danger');
  confirm.addEventListener('click', () => {
    try {
      directory.remove(record.id);
    } catch (cause) {
      error.textContent = cause.message;
      return;
    }
    dialog.close();
    onDelete(`${record.name} deleted.`, record.id);
  });
  dialog.append(
    element('p', 'management-dialog-copy', `Remove ${record.name} from the ${directory.location}?`),
    error,
    dialogActions(cancel, confirm),
  );
  dialog.showModal();
}

function matches(query, ...fields) {
  return fields.some((value) => value.toLocaleLowerCase().includes(query));
}

function priceInputValue(cents) {
  const fraction = cents % 100;
  return `${(cents - fraction) / 100}.${String(fraction).padStart(2, '0')}`;
}

function parsePrice(value) {
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

function productFields(product) {
  const fields = element('div', 'management-form-fields');
  const category = Object.assign(element('select'), { name: 'category', required: true });
  for (const value of CATEGORIES) {
    const option = Object.assign(element('option', '', value), { value });
    category.append(option);
  }
  category.value = product?.category ?? CATEGORIES[0];

  fields.append(
    field('Item name', input('name', { maxLength: 100, value: product?.name ?? '' })),
    field('Item code', input('code', {
      maxLength: 24,
      value: product?.code ?? '',
      placeholder: 'e.g. B1100',
      spellcheck: false,
    })),
    field('Category', category),
    field('Price (LKR)', input('price', {
      inputMode: 'decimal',
      pattern: '[0-9]{1,14}(?:[.][0-9]{1,2})?',
      title: 'Enter a price using up to two decimal places',
      value: product ? priceInputValue(product.priceCents) : '',
    })),
    field('Discount (%)', input('discountPercent', {
      type: 'number', min: '0', max: '100', step: '1', value: String(product?.discountPercent ?? 0),
    })),
  );
  return fields;
}

function productDirectory(store) {
  return {
    title: 'Menu catalog',
    description: 'Manage the items and prices available at checkout.',
    location: 'menu',
    singular: 'item',
    search: 'Search items',
    placeholder: 'Name, code, or category',
    columns: ['Item', 'Code', 'Category', 'Price', 'Discount', 'Actions'],
    records: () => store.read().products,
    matches: (query, product) => matches(query, product.name, product.code, product.category),
    cells: (product) => [
      element('strong', '', product.name),
      element('span', 'management-record-code', product.code),
      product.category,
      formatMoney(product.priceCents),
      product.discountPercent ? `${product.discountPercent}%` : '—',
    ],
    fields: productFields,
    values: (form) => ({
      name: form.get('name'),
      code: form.get('code'),
      category: form.get('category'),
      priceCents: parsePrice(form.get('price')),
      discountPercent: Number(form.get('discountPercent')),
    }),
    save: (record) => store.saveProduct(record),
    remove: (id) => store.removeProduct(id),
  };
}

function customerDirectory(store) {
  return {
    title: 'Customers',
    description: 'Manage the customer profiles you can attach to orders.',
    location: 'customer directory',
    singular: 'customer',
    search: 'Search customers',
    placeholder: 'Name, phone, or customer ID',
    columns: ['Name', 'Customer ID', 'Phone', 'Actions'],
    records: () => store.read().customers,
    matches: (query, customer) => matches(query, customer.name, customer.id, customer.phone),
    cells: (customer) => [
      element('strong', '', customer.name),
      element('span', 'management-record-code', customer.id),
      customer.phone,
    ],
    fields: (customer) => {
      const fields = element('div', 'management-form-fields');
      fields.append(
        field('Full name', input('name', { maxLength: 80, value: customer?.name ?? '' })),
        field('Phone number', input('phone', {
          type: 'tel', maxLength: 30, value: customer?.phone ?? '', placeholder: 'e.g. +94 77 123 4567',
        })),
      );
      return fields;
    },
    values: (form) => ({ name: form.get('name'), phone: form.get('phone') }),
    save: (record) => store.saveCustomer(record),
    remove: (id) => store.removeCustomer(id),
  };
}

function resultCount(shown, total, singular) {
  const noun = total === 1 ? singular : `${singular}s`;
  return shown === total ? `${shown} ${noun}` : `${shown} of ${total} ${noun}`;
}

function renderDirectory(root, directory) {
  const header = heading(directory.title, directory.description);
  const add = button(`Add ${directory.singular}`, 'primary');
  header.append(add);
  const panel = element('section', 'panel management-panel');
  const { toolbar, input: search, count } = searchBox(directory.search, directory.placeholder);
  const feedback = element('p', 'management-feedback');
  feedback.setAttribute('role', 'status');
  const results = element('div');
  panel.append(toolbar, feedback, results);
  root.replaceChildren(header, panel);

  function updateResults() {
    const query = search.value.trim().toLocaleLowerCase();
    const records = directory.records();
    const found = records.filter((record) => directory.matches(query, record));
    const editControls = new Map();
    count.textContent = resultCount(found.length, records.length, directory.singular);

    if (!found.length) {
      const message = records.length
        ? `No ${directory.singular}s match your search.`
        : `No ${directory.singular}s yet.`;
      results.replaceChildren(emptyState(message));
      return editControls;
    }

    const rows = found.map((record) => {
      const actions = element('div', 'management-row-actions');
      const edit = button('Edit');
      edit.setAttribute('aria-label', `Edit ${record.name}`);
      edit.addEventListener('click', () => editRecord(root, directory, record, onChange));

      const remove = button('Delete');
      remove.setAttribute('aria-label', `Delete ${record.name}`);
      remove.addEventListener('click', () => deleteRecord(root, directory, record, onChange));
      actions.append(edit, remove);
      editControls.set(record.id, edit);
      return [...directory.cells(record), actions];
    });

    results.replaceChildren(table(directory.title, directory.columns, rows));
    return editControls;
  }

  function onChange(message, editedId) {
    const editControls = updateResults();
    feedback.textContent = message;
    const nextFocus = editControls.get(editedId) ?? (editedId ? search : add);
    nextFocus.focus();
  }

  add.addEventListener('click', () => editRecord(root, directory, undefined, onChange));
  search.addEventListener('input', () => {
    feedback.textContent = '';
    updateResults();
  });
  updateResults();
}

function orderTime(createdAt) {
  const time = element('time', '', dateTimeFormat.format(new Date(createdAt)));
  time.dateTime = createdAt;
  return time;
}

function receiptTotals(order) {
  const totals = element('dl', 'management-receipt-totals');
  const pairs = [
    ['Subtotal', formatMoney(order.subtotalCents)],
    ['Discount', formatMoney(order.discountCents)],
    ['Total', formatMoney(order.totalCents)],
  ];
  for (const [label, value] of pairs) {
    const row = element('div');
    row.append(element('dt', '', label), element('dd', '', value));
    totals.append(row);
  }
  return totals;
}

function showOrderDialog(root, order, receiptId) {
  const title = order ? `Receipt ${order.id}` : 'Receipt unavailable';
  const dialog = createDialog(root, title, Boolean(order));
  const close = button('Close receipt');
  close.autofocus = true;
  let closing = false;
  function returnToOrders() {
    if (closing) return;
    closing = true;
    if (history.state?.mosPosReceiptFromList === receiptId) {
      history.back();
    } else {
      location.replace('#orders');
    }
  }
  close.addEventListener('click', returnToOrders);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    returnToOrders();
  });

  if (order) {
    const info = element('p', 'management-dialog-copy');
    info.append(order.customer?.name ?? 'Walk-in', ' · ', orderTime(order.createdAt));
    const lines = order.lines.map((line) => {
      const item = element('div', 'management-receipt-item');
      item.append(element('strong', '', line.name), element('small', 'management-record-code', line.code));
      return [
        item,
        String(line.quantity),
        formatMoney(line.priceCents),
        `${line.discountPercent}%`,
        formatMoney(line.totalCents),
      ];
    });
    const contents = [
      info,
      table('Receipt items', ['Item', 'Qty', 'Unit price', 'Discount', 'Total'], lines),
      receiptTotals(order),
    ];
    // Print a normal-flow copy so long receipts can span pages outside the scrollable dialog.
    const printable = element('article', 'management-print-receipt');
    printable.append(element('p', 'management-print-brand', 'MOS Burger POS'), element('h1', '', title),
      ...contents.map((node) => node.cloneNode(true)));
    dialog.after(printable);
    dialog.addEventListener('close', () => printable.remove(), { once: true });
    const print = button('Print receipt', 'primary');
    print.addEventListener('click', () => window.print());
    dialog.append(...contents, dialogActions(close, print));
  } else {
    const message = element('p', 'management-dialog-copy', 'This receipt is not saved in this browser.');
    message.id = 'management-receipt-unavailable';
    dialog.setAttribute('aria-describedby', message.id);
    dialog.append(message, dialogActions(close));
  }
  dialog.showModal();
  return dialog;
}

function renderOrders(root, store) {
  const { orders } = store.read();
  const header = heading('Order history', 'Look up completed sales and view their receipts.');
  const panel = element('section', 'panel management-panel');
  root.replaceChildren(header, panel);
  const receiptLinks = new Map();
  let openReceiptId = null;
  let openDialog;

  function syncReceipt(receiptId) {
    if (receiptId === openReceiptId) return;
    const previousId = openReceiptId;
    openDialog?.close();
    openReceiptId = receiptId;
    if (receiptId) {
      const order = orders.find((entry) => entry.id === receiptId);
      openDialog = showOrderDialog(root, order, receiptId);
    } else {
      openDialog = undefined;
      const focusTarget = receiptLinks.get(previousId) ?? header.querySelector('h1');
      focusTarget.focus({ preventScroll: true });
    }
  }

  if (!orders.length) {
    panel.append(emptyState('No orders yet.', 'Go to checkout', '#checkout'));
    return syncReceipt;
  }

  const { toolbar, input: search, count } = searchBox('Search orders', 'Order ID or customer');
  const results = element('div');
  panel.append(toolbar, results);

  function updateResults() {
    const query = search.value.trim().toLocaleLowerCase();
    const found = orders.filter((order) => matches(query, order.id, order.customer?.name ?? 'Walk-in'));
    receiptLinks.clear();
    count.textContent = resultCount(found.length, orders.length, 'order');
    if (!found.length) {
      results.replaceChildren(emptyState('No orders match your search.'));
      return;
    }

    const rows = found.map((order) => {
      const receipt = element('a', 'button button-secondary', 'View receipt');
      receipt.href = `#orders/${encodeURIComponent(order.id)}`;
      receipt.setAttribute('aria-label', `View receipt ${order.id}`);
      receipt.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        location.hash = receipt.hash;
        history.replaceState({ ...history.state, mosPosReceiptFromList: order.id }, '');
      });
      receiptLinks.set(order.id, receipt);
      return [
        element('strong', '', order.id),
        orderTime(order.createdAt),
        order.customer?.name ?? 'Walk-in',
        String(order.itemCount),
        formatMoney(order.totalCents),
        receipt,
      ];
    });
    results.replaceChildren(table('Order history', ['Order', 'Placed', 'Customer', 'Items', 'Total', 'Receipt'], rows));
  }

  search.addEventListener('input', updateResults);
  updateResults();
  return syncReceipt;
}

function renderReports(root, store) {
  const summary = summarizeOrders(store.read().orders);
  const header = heading('Sales reports', 'Totals for completed orders in this browser.');
  const metrics = element('dl', 'management-metrics');
  const numbers = new Intl.NumberFormat();
  const summaryValues = [
    ['Net sales', formatMoney(summary.totalCents)],
    ['Orders', numbers.format(summary.orderCount)],
    ['Items sold', numbers.format(summary.itemCount)],
    ['Average order', formatMoney(summary.averageCents)],
    ['Discounts', formatMoney(summary.discountCents)],
  ];
  for (const [label, value] of summaryValues) {
    const card = element('div', 'panel management-metric');
    card.append(element('dt', '', label), element('dd', '', value));
    metrics.append(card);
  }

  const sellers = element('section', 'panel management-panel');
  const sellersHeading = element('div', 'management-panel-heading');
  sellersHeading.append(element('h2', '', 'Top sellers'));
  sellers.append(sellersHeading);
  if (summary.orderCount) {
    sellersHeading.append(element('p', '', 'Ranked by quantity sold.'));
    const rows = summary.topProducts.slice(0, 5).map((product) => [
      element('strong', '', product.name),
      numbers.format(product.quantity),
      formatMoney(product.totalCents),
    ]);
    sellers.append(table('Top sellers', ['Item', 'Units sold', 'Net sales'], rows));
  } else {
    sellers.append(emptyState('Complete an order to see sales by item.', 'Go to checkout', '#checkout'));
  }
  root.replaceChildren(header, metrics, sellers);
}

export function renderManagement(root, route, store, { receiptId = null } = {}) {
  switch (route) {
    case 'menu':
      renderDirectory(root, productDirectory(store));
      break;
    case 'customers':
      renderDirectory(root, customerDirectory(store));
      break;
    case 'orders': {
      const syncReceipt = renderOrders(root, store);
      syncReceipt(receiptId);
      return syncReceipt;
    }
    case 'reports':
      renderReports(root, store);
      break;
  }
}
