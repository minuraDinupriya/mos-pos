import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRoute } from '../asset/js/routes.js';

test('existing section bookmarks still select the requested screen', () => {
  for (const name of ['checkout', 'menu', 'customers', 'orders', 'reports']) {
    assert.equal(resolveRoute(`#${name}`).name, name);
    assert.equal(resolveRoute(`#${name}`).receiptId, null);
  }
  for (const hash of ['', '#unknown', '#menu/extra']) {
    assert.equal(resolveRoute(hash).name, 'checkout');
  }
});

test('receipt bookmarks decode exactly once and keep the Orders section active', () => {
  assert.deepEqual(resolveRoute('#orders/O1001'), { name: 'orders', title: 'Orders', receiptId: 'O1001' });
  assert.equal(resolveRoute('#orders/A%2520B').receiptId, 'A%20B');
  assert.equal(resolveRoute('#orders/').receiptId, null);
  assert.equal(resolveRoute('#orders/%broken').receiptId, '%broken');
});
