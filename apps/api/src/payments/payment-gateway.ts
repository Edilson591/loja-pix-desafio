import { Order, PaymentAttempt, PaymentStatus } from '@prisma/client';

export interface GatewayPayment {
  id: string;
  pixCopyPaste: string | null;
  qrCode: string | null;
  expiresAt: Date | null;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface GatewayWebhook {
  event_id: string;
  gateway_payment_id: string;
  status: 'approved' | 'declined' | 'expired';
}

export interface PaymentGateway {
  readonly name: string;
  readonly supportsIdempotentCreation: boolean;
  createPixPayment(order: Order, attempt: PaymentAttempt): Promise<GatewayPayment>;
  getPayment(order: Order, attempt: PaymentAttempt): Promise<PaymentStatus>;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean;
  parseWebhook(payload: unknown, headers: Record<string, string | string[] | undefined>, rawBody?: Buffer): GatewayWebhook;
}
