const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const { PaymentsService } = require('../dist/payments/payments.service');

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.slice(1).endsWith('_test')) throw new Error('Banco de integração deve terminar em _test');
const db = new PrismaClient();
after(async () => db.$disconnect());

test('resultado incerto permanece sem reenvio após recriar o serviço', async () => {
  const product = await db.product.findFirstOrThrow({ where: { active: true } });
  const order = await db.order.create({ data: { productId: product.id, customerName: 'Teste', customerEmail: 'teste@example.com', amountCents: product.priceCents, expiresAt: new Date(Date.now() + 60000) } });
  let calls = 0;
  const gateway = { name: 'juntosefaz', supportsIdempotentCreation: false, createPixPayment: async () => { calls++; throw new Error('timeout'); } };
  await assert.rejects(new PaymentsService(db, gateway).create(order.id), (error) => error.getStatus() === 502);
  const first = await db.paymentAttempt.findFirstOrThrow({ where: { orderId: order.id } });
  assert.ok(first.creationStartedAt);
  assert.equal(first.gatewayPaymentId, null);
  const retry = await new PaymentsService(db, gateway).create(order.id);
  assert.equal(retry.id, first.id);
  assert.equal(retry.creation_pending, true);
  assert.equal(calls, 1);
  assert.equal(await db.paymentAttempt.count({ where: { orderId: order.id } }), 1);
});
