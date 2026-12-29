import { Injectable } from '@nestjs/common';
import { Order, PaymentAttempt, PaymentStatus } from '@prisma/client';
import { GatewayPayment, PaymentGateway } from './payment-gateway';

@Injectable()
export class MockGateway implements PaymentGateway {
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

  parseWebhook(): never {
    throw new Error('Webhook mock será implementado na SPEC 05');
  }
}
