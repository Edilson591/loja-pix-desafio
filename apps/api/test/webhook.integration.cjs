const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.slice(1).endsWith('_test')) throw new Error('Banco de integração deve terminar em _test');
const secret = process.env.MOCK_WEBHOOK_SECRET;
if (!secret) throw new Error('MOCK_WEBHOOK_SECRET obrigatório para o teste');
const db = new PrismaClient();
const base = `http://127.0.0.1:${process.env.TEST_API_PORT || 3000}/api/v1`;
after(async () => db.$disconnect());

async function waitFor(check, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Tempo esgotado aguardando processamento');
}

async function webhook(body, signature) {
  const raw = JSON.stringify(body);
  return fetch(`${base}/webhooks/payment`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-mock-signature': signature ?? createHmac('sha256', secret).update(raw).digest('hex') }, body: raw,
  });
}

async function fixture(tag, orderData = {}) {
  const product = await db.product.findFirstOrThrow({ where: { active: true } });
  const order = await db.order.create({ data: { productId: product.id, customerName: 'Teste', customerEmail: 'teste@example.com', amountCents: product.priceCents, expiresAt: new Date(Date.now() + 120000), ...orderData } });
  const attempt = await db.paymentAttempt.create({ data: { orderId: order.id, gateway: 'mock', gatewayPaymentId: `mock_${tag}`, idempotencyKey: `key_${tag}`, createdAt: new Date(Date.now() + 60000) } });
  return { order, attempt };
}

test('assinatura, evento duplicado concorrente e aprovação idempotente', async () => {
  const { order, attempt } = await fixture('approve');
  const body = { event_id: 'event-approve', gateway_payment_id: attempt.gatewayPaymentId, status: 'approved' };
  assert.equal((await webhook(body, '0'.repeat(64))).status, 401);
  assert.equal(await db.webhookEvent.count({ where: { eventId: body.event_id } }), 0);
  const responses = await Promise.all(Array.from({ length: 8 }, () => webhook(body)));
  assert.ok(responses.every((response) => response.status === 200));
  const event = await waitFor(async () => { const row = await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }); return row?.status === 'processed' && row; });
  const paid = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(paid.status, 'paid');
  assert.ok(paid.accessCode);
  assert.equal(event.attemptCount, 1);
  assert.ok(event.processedAt);
  assert.equal(await db.webhookEvent.count({ where: { eventId: body.event_id } }), 1);
  await webhook(body);
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).accessCode, paid.accessCode);
});

test('assinatura é validada sobre bytes originais antes do parse JSON', async () => {
  const raw = '{"event_id":';
  const request = (signature) => fetch(`${base}/webhooks/payment`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mock-signature': signature }, body: raw });
  assert.equal((await request('0'.repeat(64))).status, 401);
  assert.equal((await request(createHmac('sha256', secret).update(raw).digest('hex'))).status, 400);
});

test('pagamento desconhecido é recebido e encaminhado para análise', async () => {
  const body = { event_id: 'event-unknown', gateway_payment_id: 'unknown-id', status: 'approved' };
  assert.equal((await webhook(body)).status, 200);
  const event = await waitFor(async () => { const row = await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }); return row?.status === 'needs_review' && row; });
  assert.equal(event.attemptCount, 1);
  assert.equal(event.processedAt, null);
});

test('falha é registrada e reprocessada depois da recuperação', async () => {
  const { order, attempt } = await fixture('retry');
  await db.$executeRawUnsafe(`ALTER TABLE orders ADD CONSTRAINT integration_reject_paid CHECK (id <> '${order.id}' OR status <> 'paid')`);
  try {
    const body = { event_id: 'event-retry', gateway_payment_id: attempt.gatewayPaymentId, status: 'approved' };
    assert.equal((await webhook(body)).status, 200);
    const failed = await waitFor(async () => { const row = await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }); return row?.status === 'failed' && row; });
    assert.equal(failed.attemptCount, 1);
    assert.ok(failed.lastError);
    assert.equal(failed.processedAt, null);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'pending');
    await db.$executeRawUnsafe('ALTER TABLE orders DROP CONSTRAINT integration_reject_paid');
    const processed = await waitFor(async () => { const row = await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }); return row?.status === 'processed' && row; });
    assert.equal(processed.attemptCount, 2);
    assert.equal(processed.lastError, null);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'paid');
  } finally {
    await db.$executeRawUnsafe('ALTER TABLE orders DROP CONSTRAINT IF EXISTS integration_reject_paid');
  }
});

test('falhas esgotadas são encaminhadas para análise', async () => {
  const { order, attempt } = await fixture('exhausted');
  await db.$executeRawUnsafe(`ALTER TABLE orders ADD CONSTRAINT integration_exhausted CHECK (id <> '${order.id}' OR status <> 'paid')`);
  try {
    const body = { event_id: 'event-exhausted', gateway_payment_id: attempt.gatewayPaymentId, status: 'approved' };
    assert.equal((await webhook(body)).status, 200);
    const failed = await waitFor(async () => { const row = await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }); return row?.status === 'failed' && row; });
    await db.webhookEvent.update({ where: { id: failed.id }, data: { attemptCount: 4, updatedAt: new Date(Date.now() - 10000) } });
    const review = await waitFor(async () => { const row = await db.webhookEvent.findUnique({ where: { id: failed.id } }); return row?.status === 'needs_review' && row; });
    assert.equal(review.attemptCount, 5);
    assert.equal(review.processedAt, null);
    assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'pending');
  } finally {
    await db.$executeRawUnsafe('ALTER TABLE orders DROP CONSTRAINT IF EXISTS integration_exhausted');
  }
});

test('webhook recusado encerra tentativa sem encerrar o pedido', async () => {
  const { order, attempt } = await fixture('decline');
  const body = { event_id: 'event-decline', gateway_payment_id: attempt.gatewayPaymentId, status: 'declined' };
  assert.equal((await webhook(body)).status, 200);
  await waitFor(async () => (await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }))?.status === 'processed');
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'pending');
  assert.equal((await db.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status, 'declined');
});

test('pedido fora do prazo e tentativa pendente expiram juntos', async () => {
  const { order, attempt } = await fixture('expired', { expiresAt: new Date(Date.now() - 1000) });
  await waitFor(async () => (await db.order.findUniqueOrThrow({ where: { id: order.id } })).status === 'expired');
  assert.equal((await db.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status, 'expired');
});

test('aprovação tardia de pedido cancelado não libera acesso', async () => {
  const { order, attempt } = await fixture('late');
  const cancelled = await fetch(`${base}/orders/${order.id}/cancel`, { method: 'POST' });
  assert.equal(cancelled.status, 201);
  const body = { event_id: 'event-late', gateway_payment_id: attempt.gatewayPaymentId, status: 'approved' };
  assert.equal((await webhook(body)).status, 200);
  await waitFor(async () => (await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }))?.status === 'needs_review');
  const current = await db.order.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(current.status, 'cancelled');
  assert.equal(current.accessCode, null);
});

test('reconciliação aprova sem webhook e GET não altera o banco', async () => {
  const { order, attempt } = await fixture('reconcile');
  const first = await fetch(`${base}/orders/${order.id}`);
  const before = await first.json();
  const second = await fetch(`${base}/orders/${order.id}`);
  const after = await second.json();
  assert.equal(before.updated_at, after.updated_at);
  assert.equal(before.current_attempt.updated_at, after.current_attempt.updated_at);
  await db.paymentAttempt.update({ where: { id: attempt.id }, data: { createdAt: new Date(Date.now() - 10000) } });
  const paid = await waitFor(async () => { const row = await db.order.findUniqueOrThrow({ where: { id: order.id } }); return row.status === 'paid' && row; });
  assert.ok(paid.accessCode);
  assert.equal((await db.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status, 'approved');
});

test('quinta recusa por webhook encerra o pedido como failed', async () => {
  const { order, attempt } = await fixture('fifth');
  await db.paymentAttempt.update({ where: { id: attempt.id }, data: { status: 'declined' } });
  for (let i = 2; i <= 4; i++) {
    await db.paymentAttempt.create({ data: { orderId: order.id, gateway: 'mock', gatewayPaymentId: `mock_fifth_${i}`, idempotencyKey: `key_fifth_${i}`, status: 'declined' } });
  }
  const final = await db.paymentAttempt.create({ data: { orderId: order.id, gateway: 'mock', gatewayPaymentId: 'mock_fifth_5', idempotencyKey: 'key_fifth_5', createdAt: new Date(Date.now() + 60000) } });
  const body = { event_id: 'event-fifth', gateway_payment_id: final.gatewayPaymentId, status: 'declined' };
  assert.equal((await webhook(body)).status, 200);
  await waitFor(async () => (await db.webhookEvent.findFirst({ where: { eventId: body.event_id } }))?.status === 'processed');
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status, 'failed');
});
