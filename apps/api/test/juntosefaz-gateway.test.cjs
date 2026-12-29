const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JuntosSeFazGateway } = require('../dist/payments/juntosefaz.gateway');
const { PaymentsService } = require('../dist/payments/payments.service');

test('adapter usa o contrato de criação documentado e consulta não autoritativa', async () => {
  const previousFetch = global.fetch;
  const previousToken = process.env.JUNTOSEFAZ_TOKEN;
  const previousUrl = process.env.JUNTOSEFAZ_BASE_URL;
  const calls = [];
  process.env.JUNTOSEFAZ_TOKEN = 'token-sintetico';
  delete process.env.JUNTOSEFAZ_BASE_URL;
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    const data = options.method === 'POST'
      ? { id: 'payments_test', pix_code: 'SIMULATED_PIX_NOT_PAYABLE', environment: 'staging', simulated: true }
      : { id: 'payments_test', status: 'approved', environment: 'staging', simulated: true };
    return { ok: true, json: async () => data };
  };
  try {
    const gateway = new JuntosSeFazGateway();
    const order = { amountCents: 2990 };
    const attempt = { id: 'attempt-1', gatewayPaymentId: 'payments_test' };
    const payment = await gateway.createPixPayment(order, attempt);
    assert.equal(payment.id, 'payments_test');
    assert.equal(payment.pixCopyPaste, 'SIMULATED_PIX_NOT_PAYABLE');
    assert.deepEqual(JSON.parse(calls[0].options.body), { amount: 29.9, currency: 'BRL', method: 'pix', reference: 'attempt-1' });
    assert.equal(await gateway.getPayment(order, attempt), 'pending');
    assert.equal(calls[1].options.method, 'GET');
    assert.equal(gateway.verifyWebhookSignature(), false);
  } finally {
    global.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.JUNTOSEFAZ_TOKEN; else process.env.JUNTOSEFAZ_TOKEN = previousToken;
    if (previousUrl === undefined) delete process.env.JUNTOSEFAZ_BASE_URL; else process.env.JUNTOSEFAZ_BASE_URL = previousUrl;
  }
});

test('criação incerta em gateway sem idempotência não é reenviada', async () => {
  const attempt = { id: 'a', orderId: 'o', gateway: 'juntosefaz', idempotencyKey: 'chave', gatewayPaymentId: null, creationStartedAt: null, status: 'pending' };
  let calls = 0;
  const db = {
    order: { findUniqueOrThrow: async () => ({ id: 'o', status: 'pending', expiresAt: new Date(Date.now() + 60000) }) },
    paymentAttempt: {
      updateMany: async () => { if (attempt.creationStartedAt) return { count: 0 }; attempt.creationStartedAt = new Date(); return { count: 1 }; },
      findUniqueOrThrow: async () => attempt,
    },
  };
  const gateway = { name: 'juntosefaz', supportsIdempotentCreation: false, createPixPayment: async () => { calls++; throw new Error('timeout'); } };
  const service = new PaymentsService(db, gateway);
  await assert.rejects(service.ensureCreated(attempt), (error) => error.getStatus() === 502);
  await service.ensureCreated(attempt);
  assert.equal(calls, 1);
  assert.equal(attempt.idempotencyKey, 'chave');
  assert.equal(attempt.gatewayPaymentId, null);
});
