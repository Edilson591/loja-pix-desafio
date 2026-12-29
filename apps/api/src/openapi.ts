import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

const error = (description: string) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiError' } } } });
const json = (schema: object) => ({ 'application/json': { schema } });
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const id = { name: 'id', in: 'path' as const, required: true, schema: { type: 'string' as const }, description: 'Identificador retornado pela API' };

export function createOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle('Loja Pix — API').setDescription('Catálogo, pedidos e pagamentos Pix simulados. O staging Juntos Se Faz é demonstrativo e não confirma pagamentos.').setVersion('1.0').build();
  const document = SwaggerModule.createDocument(app, config);
  document.components = {
    ...document.components,
    schemas: {
      ApiError: { type: 'object', required: ['statusCode', 'error', 'message'], properties: { statusCode: { type: 'integer' }, error: { type: 'string' }, message: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] } } },
      Product: { type: 'object', required: ['id', 'slug', 'name', 'description', 'price_cents'], properties: { id: { type: 'string' }, slug: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, price_cents: { type: 'integer', minimum: 1, description: 'Valor em centavos' } } },
      CreateOrder: { type: 'object', additionalProperties: false, required: ['product_id', 'customer_name', 'customer_email'], properties: { product_id: { type: 'string' }, customer_name: { type: 'string', maxLength: 200 }, customer_email: { type: 'string', format: 'email', maxLength: 254 } } },
      Attempt: { type: 'object', required: ['id', 'order_id', 'gateway', 'method', 'status', 'creation_pending'], properties: { id: { type: 'string' }, order_id: { type: 'string' }, gateway: { type: 'string', enum: ['mock', 'juntosefaz'] }, gateway_payment_id: { type: 'string', nullable: true }, method: { type: 'string', example: 'pix' }, status: { type: 'string', enum: ['pending', 'approved', 'declined', 'expired', 'cancelled'] }, qr_code: { type: 'string', nullable: true }, pix_copy_paste: { type: 'string', nullable: true }, expires_at: { type: 'string', format: 'date-time', nullable: true }, created_at: { type: 'string', format: 'date-time' }, updated_at: { type: 'string', format: 'date-time' }, creation_pending: { type: 'boolean' } } },
      Order: { type: 'object', required: ['id', 'product_id', 'customer_name', 'customer_email', 'amount_cents', 'status', 'expires_at', 'current_attempt'], properties: { id: { type: 'string' }, product_id: { type: 'string' }, customer_name: { type: 'string' }, customer_email: { type: 'string', format: 'email' }, amount_cents: { type: 'integer', description: 'Valor do produto no momento da compra, em centavos' }, status: { type: 'string', enum: ['pending', 'paid', 'failed', 'cancelled', 'expired'] }, access_code: { type: 'string', nullable: true }, expires_at: { type: 'string', format: 'date-time' }, created_at: { type: 'string', format: 'date-time' }, updated_at: { type: 'string', format: 'date-time' }, current_attempt: { allOf: [ref('Attempt')], nullable: true } } },
      MockWebhook: { type: 'object', additionalProperties: false, required: ['event_id', 'gateway_payment_id', 'status'], properties: { event_id: { type: 'string' }, gateway_payment_id: { type: 'string' }, status: { type: 'string', enum: ['approved', 'declined', 'expired'] } } },
    },
  };
  document.paths = {
    '/api/v1/health': { get: { tags: ['Saúde'], summary: 'Verifica API e conexão com banco', responses: { 200: { description: 'Banco acessível', content: json({ type: 'object', properties: { status: { type: 'string', example: 'ok' }, database: { type: 'string', example: 'up' } } }) }, 503: error('Banco indisponível') } } },
    '/api/v1/products': { get: { tags: ['Produtos'], summary: 'Lista produtos ativos', responses: { 200: { description: 'Produtos ativos', content: json({ type: 'array', items: ref('Product') }) } } } },
    '/api/v1/products/{id}': { get: { tags: ['Produtos'], summary: 'Consulta produto ativo', parameters: [id], responses: { 200: { description: 'Produto', content: json(ref('Product')) }, 404: error('Produto inexistente ou inativo') } } },
    '/api/v1/orders': { post: { tags: ['Pedidos'], summary: 'Cria pedido pendente com valor do banco', requestBody: { required: true, content: json(ref('CreateOrder')) }, responses: { 201: { description: 'Pedido criado', content: json(ref('Order')) }, 400: error('Entrada inválida ou produto inativo'), 404: error('Produto inexistente'), 429: error('Limite de requisições') } } },
    '/api/v1/orders/{id}': { get: { tags: ['Pedidos'], summary: 'Consulta pedido e tentativa atual sem alterar estado', parameters: [id], responses: { 200: { description: 'Pedido', content: json(ref('Order')) }, 404: error('Pedido inexistente') } } },
    '/api/v1/orders/{id}/cancel': { post: { tags: ['Pedidos'], summary: 'Cancela pedido pendente e tentativa local', parameters: [id], responses: { 201: { description: 'Pedido cancelado', content: json(ref('Order')) }, 404: error('Pedido inexistente'), 409: error('Pedido final ou fora do prazo'), 429: error('Limite de requisições') } } },
    '/api/v1/orders/{id}/payment-attempts': { post: { tags: ['Pagamentos'], summary: 'Cria ou recupera tentativa Pix pendente', parameters: [id], responses: { 201: { description: 'Tentativa Pix', content: json(ref('Attempt')) }, 404: error('Pedido inexistente'), 409: error('Pedido não aceita pagamento'), 429: error('Limite de requisições'), 502: error('Falha na criação no gateway') } } },
    '/api/v1/webhooks/payment': { post: { tags: ['Webhooks'], summary: 'Recebe evento autenticado do mock', description: 'No mock, o cabeçalho é HMAC-SHA256 hexadecimal dos bytes originais do JSON com MOCK_WEBHOOK_SECRET. O staging não aceita webhooks sem autenticação documentada.', parameters: [{ name: 'x-mock-signature', in: 'header', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: json(ref('MockWebhook')) }, responses: { 200: { description: 'Evento persistido ou duplicado', content: json({ type: 'object', properties: { received: { type: 'boolean', example: true } } }) }, 400: error('Evento inválido'), 401: error('Assinatura inválida') } } },
  };
  return document;
}
