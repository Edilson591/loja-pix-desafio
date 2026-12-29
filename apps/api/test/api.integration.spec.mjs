import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.slice(1).endsWith('_test')) throw new Error('Banco de integração deve terminar em _test');
const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
const api = request(`http://127.0.0.1:${process.env.TEST_API_PORT || 3301}`);
let product;
const secret = process.env.MOCK_WEBHOOK_SECRET;

async function waitFor(check) {
  for (let i = 0; i < 80; i++) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Tempo esgotado aguardando o estado');
}

function signed(body) {
  const raw = JSON.stringify(body);
  return { raw, signature: createHmac('sha256', secret).update(raw).digest('hex') };
}

beforeAll(async () => { product = await db.product.findFirstOrThrow({ where: { active: true } }); });
afterAll(async () => db.$disconnect());

describe.sequential('fluxos da API com banco isolado', () => {
  it('publica Swagger e OpenAPI com rotas e contrato de pedido', async () => {
    await api.get('/api/v1/docs').expect(200).expect('Content-Type', /html/);
    const response = await api.get('/api/v1/docs-json').expect(200);
    expect(Object.keys(response.body.paths).sort()).toEqual([
      '/api/v1/health', '/api/v1/orders', '/api/v1/orders/{id}',
      '/api/v1/orders/{id}/cancel', '/api/v1/orders/{id}/payment-attempts',
      '/api/v1/products', '/api/v1/products/{id}', '/api/v1/webhooks/payment',
    ].sort());
    expect(response.body.components.schemas.CreateOrder.required.sort()).toEqual(['customer_email', 'customer_name', 'product_id']);
    expect(response.body.paths['/api/v1/orders'].post.responses['201']).toBeDefined();
    expect(response.body.paths['/api/v1/orders/{id}/cancel'].post.responses['201']).toBeDefined();
    expect(response.body.paths['/api/v1/webhooks/payment'].post.responses['200']).toBeDefined();
  });

  it('valida entrada e mantém preço calculado no servidor', async () => {
    await api.post('/api/v1/orders').send({ product_id: product.id, customer_name: 'Teste', customer_email: 'teste@example.com', amount_cents: 1 }).expect(400);
    const response = await api.post('/api/v1/orders').send({ product_id: product.id, customer_name: 'Teste', customer_email: 'teste@example.com' }).expect(201);
    expect(response.body.amount_cents).toBe(product.priceCents);
    expect((await db.order.findUniqueOrThrow({ where: { id: response.body.id } })).amountCents).toBe(product.priceCents);
  });

  it('aprova Pix e impede efeitos duplicados e novo pagamento', async () => {
    const order = (await api.post('/api/v1/orders').send({ product_id: product.id, customer_name: 'Teste', customer_email: 'flow@example.com' }).expect(201)).body;
    const responses = await Promise.all(Array.from({ length: 8 }, () => api.post(`/api/v1/orders/${order.id}/payment-attempts`)));
    expect(responses.every((response) => response.status === 201)).toBe(true);
    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    const payment = responses[0].body;
    const body = { event_id: 'flow-approved', gateway_payment_id: payment.gateway_payment_id, status: 'approved' };
    const { raw, signature } = signed(body);
    const posts = await Promise.all(Array.from({ length: 5 }, () => api.post('/api/v1/webhooks/payment').set('content-type', 'application/json').set('x-mock-signature', signature).send(raw)));
    expect(posts.every((response) => response.status === 200)).toBe(true);
    const paid = await waitFor(async () => { const result = await api.get(`/api/v1/orders/${order.id}`); return result.body.status === 'paid' && result.body; });
    expect(paid.access_code).toBeTruthy();
    expect(await db.webhookEvent.count({ where: { eventId: body.event_id } })).toBe(1);
    await api.post(`/api/v1/orders/${order.id}/payment-attempts`).expect(409);
  }, 25000);

  it('recusa permite nova tentativa e cancelamento encerra ambas', async () => {
    const order = (await api.post('/api/v1/orders').send({ product_id: product.id, customer_name: 'Teste', customer_email: 'recusa@example.com' }).expect(201)).body;
    const first = (await api.post(`/api/v1/orders/${order.id}/payment-attempts`).expect(201)).body;
    const result = await waitFor(async () => { const response = await api.get(`/api/v1/orders/${order.id}`); return response.body.current_attempt?.status === 'declined' && response.body; });
    expect(result.status).toBe('pending');
    const second = (await api.post(`/api/v1/orders/${order.id}/payment-attempts`).expect(201)).body;
    expect(second.id).not.toBe(first.id);
    const cancelled = (await api.post(`/api/v1/orders/${order.id}/cancel`).expect(201)).body;
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.current_attempt.status).toBe('cancelled');
    await api.post(`/api/v1/orders/${order.id}/payment-attempts`).expect(409);
  }, 25000);

  it('aplica CORS, Helmet e limite apenas aos POSTs de cliente', async () => {
    const allowed = await api.get('/api/v1/products').set('Origin', 'http://localhost:5173').expect(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    const denied = await api.get('/api/v1/products').set('Origin', 'http://other.invalid').expect(200);
    expect(denied.headers['access-control-allow-origin']).not.toBe('http://other.invalid');
    const first = await api.post('/api/v1/orders').send({}).expect(400);
    expect(first.headers.ratelimit).toMatch(/limit=30/);
    const remaining = Number(first.headers.ratelimit.match(/remaining=(\d+)/)?.[1]);
    expect(Number.isInteger(remaining)).toBe(true);
    for (let i = 0; i < remaining; i++) await api.post('/api/v1/orders').send({}).expect(400);
    const blocked = await api.post('/api/v1/orders').send({}).expect(429);
    expect(blocked.body).toMatchObject({ statusCode: 429, error: 'Too Many Requests' });
    await api.get('/api/v1/products').expect(200);
    for (let i = 0; i < 35; i++) await api.post('/api/v1/webhooks/payment').send({}).expect(401);
  }, 25000);
});
