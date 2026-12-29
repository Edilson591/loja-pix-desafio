const { test } = require('node:test');
const assert = require('node:assert/strict');
const { OrderStatus } = require('@prisma/client');
const { assertOrderTransition } = require('../dist/orders/order-state');

for (const from of Object.values(OrderStatus)) {
  for (const to of Object.values(OrderStatus)) {
    test(`${from} → ${to}`, () => {
      if (from === 'pending' && to !== 'pending') {
        assert.doesNotThrow(() => assertOrderTransition(from, to));
      } else {
        assert.throws(() => assertOrderTransition(from, to), (error) => error.getStatus() === 409);
      }
    });
  }
}
