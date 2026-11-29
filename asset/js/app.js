import { createCheckoutView } from './checkout.js';
import { renderManagement } from './management.js';
import { createStore, STORAGE_KEY } from './pos.js';
import { resolveRoute } from './routes.js';

const main = document.querySelector('#main-content');
const view = document.querySelector('#view');
const navigation = [...document.querySelectorAll('[data-route]')];
const store = createStore({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
const renderCheckout = createCheckoutView(store);

let renderedSection;
let syncReceipt;

function renderRoute({ focus = false, refresh = false } = {}) {
  const { name, title, receiptId } = resolveRoute(location.hash);
  document.title = `${title} | MOS Burger POS`;

  for (const link of navigation) {
    if (link.dataset.route === name) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  try {
    if (!refresh && name === 'orders' && syncReceipt) {
      syncReceipt(receiptId);
      return;
    }

    view.toggleAttribute('data-route-entry', renderedSection !== name);
    view.replaceChildren();
    syncReceipt = undefined;
    if (name === 'checkout') {
      renderCheckout(view);
    } else {
      syncReceipt = renderManagement(view, name, store, { receiptId });
    }
    renderedSection = name;
  } catch (error) {
    renderedSection = undefined;
    syncReceipt = undefined;
    const message = document.createElement('section');
    message.className = 'panel empty-state';
    const heading = document.createElement('h1');
    heading.textContent = 'Workspace unavailable';
    const description = document.createElement('p');
    description.textContent = error.message;
    message.append(heading, description);
    view.replaceChildren(message);
  }

  if (focus && !view.querySelector('dialog[open]')) {
    const heading = view.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus();
  }
}

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});

window.addEventListener('hashchange', () => renderRoute({ focus: true }));
window.addEventListener('storage', (event) => {
  if ((event.key === STORAGE_KEY || event.key === null) && !view.contains(document.activeElement)) {
    renderRoute({ refresh: true });
  }
});

renderRoute();
