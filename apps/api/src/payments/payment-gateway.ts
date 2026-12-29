import { Order, PaymentAttempt, PaymentStatus } from '@prisma/client';

export interface GatewayPayment {
  id: string;
  pixCopyPaste: string | null;
  qrCode: string | null;
  expiresAt: Date | null;
}

export interface PaymentGateway {
  createPixPayment(order: Order, attempt: PaymentAttempt): Promise<GatewayPayment>;
  getPayment(order: Order, attempt: PaymentAttempt): Promise<PaymentStatus>;
  parseWebhook(payload: unknown, headers: Record<string, string | string[] | undefined>): unknown;
}
