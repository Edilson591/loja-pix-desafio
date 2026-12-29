import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Order, PaymentAttempt, PaymentStatus } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { GatewayPayment, GatewayWebhook, PaymentGateway } from './payment-gateway';

export function validMockSignature(rawBody: Buffer, signature: string | string[] | undefined): boolean {
  const secret = process.env.MOCK_WEBHOOK_SECRET;
  if (!secret || typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

@Injectable()
export class MockGateway implements PaymentGateway {
  readonly name = 'mock';
  readonly supportsIdempotentCreation = true;

  async createPixPayment(order: Order, attempt: PaymentAttempt): Promise<GatewayPayment> {
    return {
      id: `mock_${attempt.idempotencyKey}`,
      pixCopyPaste: `SIMULACAO-SEM-VALOR-${attempt.idempotencyKey}`,
      qrCode: null,
      expiresAt: order.expiresAt,
    };
  }

  async getPayment(order: Order, attempt: PaymentAttempt): Promise<PaymentStatus> {
    if (Date.now() - attempt.createdAt.getTime() < 5000) return PaymentStatus.pending;
    if (order.customerEmail.includes('recusa@')) return PaymentStatus.declined;
    if (order.customerEmail.includes('expira@')) return PaymentStatus.expired;
    return PaymentStatus.approved;
  }

  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean {
    return validMockSignature(rawBody, headers['x-mock-signature']);
  }

  parseWebhook(payload: unknown, headers: Record<string, string | string[] | undefined>, rawBody?: Buffer): GatewayWebhook {
    const signature = headers['x-mock-signature'];
    if (!rawBody || !validMockSignature(rawBody, signature)) {
      throw new UnauthorizedException('Assinatura inválida');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new BadRequestException('Evento inválido');
    const body = payload as Record<string, unknown>;
    if (Object.keys(body).some((key) => !['event_id', 'gateway_payment_id', 'status'].includes(key)) ||
      typeof body.event_id !== 'string' || !body.event_id.trim() || body.event_id.length > 200 ||
      typeof body.gateway_payment_id !== 'string' || !body.gateway_payment_id.trim() || body.gateway_payment_id.length > 200 ||
      !['approved', 'declined', 'expired'].includes(String(body.status))) {
      throw new BadRequestException('Evento inválido');
    }
    return body as unknown as GatewayWebhook;
  }
}
