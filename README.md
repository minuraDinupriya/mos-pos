# MOS POS

MOS POS is a browser-based point-of-sale demo for a burger shop. It uses vanilla JavaScript, HTML, and CSS and keeps the original menu and Sri Lankan rupee (LKR) pricing. You can ring up a sale, manage the menu and customer list, and review completed orders and sales reports.

## Run locally

Install Node.js 24 LTS, then clone the repository and run the development server. The project has zero npm dependencies. [Node.js downloads](https://nodejs.org/en/download)

```sh
git clone https://github.com/minuraDinupriya/mos-pos.git
cd mos-pos
npm start
```

Open the app at the default local address. Set the `PORT` environment variable before starting if port `8080` is in use. [MOS POS on localhost](http://127.0.0.1:8080)

## Demo walkthrough

1. In **Checkout**, search the menu or filter by category. Each selected item shows its quantity in the order. On smaller screens, **View order** displays the discounted total in LKR and jumps to the cart.
2. Choose a saved customer or keep the order as a walk-in, then select **Complete order** to save a demo receipt.
3. Select **View receipt** to open the saved order. Each receipt has a direct link that can be reopened in the same browser profile. Select **Print receipt** for a print-friendly copy. Open **Reports** to see totals from completed orders.
4. Edit a product in **Menu** or add a customer in **Customers**, then reload. Changes persist in browser storage. Open the earlier receipt to see the item names and prices at the time of sale.

## Code structure

- The application shell defines the layout and the sections for Checkout, Menu, Customers, Orders, and Reports. Hash navigation supports direct links to each section on static hosts. [`index.html`](index.html)
- The interface modules handle navigation, the checkout draft, menu and customer management, and sales views. [`asset/js/app.js`](asset/js/app.js) · [`asset/js/checkout.js`](asset/js/checkout.js) · [`asset/js/management.js`](asset/js/management.js)
- The domain module owns validation, pricing, order creation, and browser storage. Monetary calculations use integer minor units. Completed orders store their own line items so later catalog edits preserve receipt totals. [`asset/js/pos.js`](asset/js/pos.js)
- Sample menu items and customers populate the app on first launch. [`asset/js/seed.js`](asset/js/seed.js)

Data is saved in `localStorage` for the current browser profile and site address. Clearing the site's storage resets the demo. Use a single tab with sample data and simulated payments.

## Tests

```sh
npm test
```

The tests use Node.js's built-in test runner to check the POS logic without a browser. GitHub Actions runs the same command for pull requests targeting `main` and for pushes to `main`.
