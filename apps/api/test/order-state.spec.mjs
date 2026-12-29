import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { assertOrderTransition } = require('../dist/orders/order-state.js');
const statuses = ['pending', 'paid', 'failed', 'cancelled', 'expired'];

describe('máquina de estados do pedido', () => {
  for (const from of statuses) {
    for (const to of statuses) {
      it(`${from} → ${to}`, () => {
        if (from === 'pending' && to !== 'pending') expect(() => assertOrderTransition(from, to)).not.toThrow();
        else expect(() => assertOrderTransition(from, to)).toThrow();
      });
    }
  }
});
