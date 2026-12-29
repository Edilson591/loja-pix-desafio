const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MockGateway } = require('../dist/payments/mock.gateway');
const { PaymentsService } = require('../dist/payments/payments.service');

test('mock produz identificação estável com a mesma chave', async () => {
  const gateway = new MockGateway();
  const attempt = { idempotencyKey: 'chave-estavel' };
  const order = { expiresAt: new Date() };
  assert.deepEqual(await gateway.createPixPayment(order, attempt), await gateway.createPixPayment(order, attempt));
});

test('mock determina resultado pelo tempo persistido e e-mail', async () => {
  const gateway = new MockGateway();
  const old = { createdAt: new Date(Date.now() - 6000) };
  assert.equal(await gateway.getPayment({ customerEmail: 'pessoa@example.com' }, { createdAt: new Date() }), 'pending');
  assert.equal(await gateway.getPayment({ customerEmail: 'pessoa@example.com' }, old), 'approved');
  assert.equal(await gateway.getPayment({ customerEmail: 'recusa@example.com' }, old), 'declined');
  assert.equal(await gateway.getPayment({ customerEmail: 'expira@example.com' }, old), 'expired');
});

test('falha de criação permite reenvio com a mesma chave persistida', async () => {
  const attempt = { id: 'a', orderId: 'o', gateway: 'mock', idempotencyKey: 'chave', gatewayPaymentId: null, status: 'pending' };
  const keys = [];
  const db = {
    order: { findUniqueOrThrow: async () => ({ id: 'o', status: 'pending', expiresAt: new Date(Date.now() + 60000) }) },
    paymentAttempt: {
      updateMany: async ({ data }) => Object.assign(attempt, data),
      findUniqueOrThrow: async () => attempt,
    },
  };
  const gateway = { name: 'mock', supportsIdempotentCreation: true, createPixPayment: async (_order, input) => {
    keys.push(input.idempotencyKey);
    if (keys.length === 1) throw new Error('timeout');
    return { id: 'mock_chave', pixCopyPaste: 'simulado', qrCode: null, expiresAt: null };
  } };
  const service = new PaymentsService(db, gateway);
  await assert.rejects(service.ensureCreated(attempt), (error) => error.getStatus() === 502);
  assert.equal(attempt.gatewayPaymentId, null);
  await service.ensureCreated(attempt);
  assert.deepEqual(keys, ['chave', 'chave']);
  assert.equal(attempt.gatewayPaymentId, 'mock_chave');
});
