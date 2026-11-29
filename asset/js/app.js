import { createCheckoutView } from './checkout.js';
import { renderManagement } from './management.js';
import { createStore, STORAGE_KEY } from './pos.js';

const routes = new Map([
  ['checkout', 'Checkout'],
  ['menu', 'Menu'],
  ['customers', 'Customers'],
  ['orders', 'Orders'],
  ['reports', 'Reports'],
]);

const main = document.querySelector('#main-content');
const view = document.querySelector('#view');
const navigation = [...document.querySelectorAll('[data-route]')];
const store = createStore({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
const renderCheckout = createCheckoutView(store);

function currentRoute() {
  const requested = location.hash.slice(1);
  return routes.has(requested) ? requested : 'checkout';
}

function renderRoute({ focus = false } = {}) {
  const route = currentRoute();
  document.title = `${routes.get(route)} | MOS Burger POS`;

  for (const link of navigation) {
    if (link.dataset.route === route) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  view.replaceChildren();
  try {
    if (route === 'checkout') {
      renderCheckout(view);
    } else {
      renderManagement(view, route, store);
    }
  } catch (error) {
    const message = document.createElement('section');
    message.className = 'panel empty-state';
    const heading = document.createElement('h1');
    heading.textContent = 'Workspace unavailable';
    const description = document.createElement('p');
    description.textContent = error.message;
    message.append(heading, description);
    view.replaceChildren(message);
  }

  if (focus) {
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
    renderRoute();
  }
});

renderRoute();
