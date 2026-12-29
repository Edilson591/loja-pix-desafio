import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Order, PaymentAttempt, PaymentStatus } from '@prisma/client';
import { GatewayPayment, GatewayWebhook, PaymentGateway } from './payment-gateway';

/** Adapter para o staging demonstrativo sem persistência, não para produção. */
@Injectable()
export class JuntosSeFazGateway implements PaymentGateway {
  readonly name = 'juntosefaz';
  readonly supportsIdempotentCreation = false;

  private async call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    const token = process.env.JUNTOSEFAZ_TOKEN;
    const baseUrl = process.env.JUNTOSEFAZ_BASE_URL ?? 'https://www.juntosefaz.com.br/gateway/api/v1';
    const parsed = new URL(baseUrl);
    if (!token || parsed.protocol !== 'https:' || parsed.hostname !== 'www.juntosefaz.com.br' || parsed.pathname.replace(/\/$/, '') !== '/gateway/api/v1') {
      throw new Error('Configuração do staging inválida');
    }
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error(`Staging retornou HTTP ${response.status}`);
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Resposta de staging inválida');
    return data as Record<string, unknown>;
  }

  async createPixPayment(order: Order, attempt: PaymentAttempt): Promise<GatewayPayment> {
    const data = await this.call('/payments', {
      method: 'POST',
      body: JSON.stringify({ amount: order.amountCents / 100, currency: 'BRL', method: 'pix', reference: attempt.id }),
    });
    if (typeof data.id !== 'string' || !data.id || typeof data.pix_code !== 'string' || !data.pix_code || data.simulated !== true || data.environment !== 'staging') {
      throw new Error('Resposta de criação do staging inválida');
    }
    return { id: data.id, pixCopyPaste: data.pix_code, qrCode: null, expiresAt: null };
  }

  async getPayment(_order: Order, attempt: PaymentAttempt): Promise<PaymentStatus> {
    if (!attempt.gatewayPaymentId) throw new Error('Pagamento sem identificador do gateway');
    const data = await this.call(`/payments/${encodeURIComponent(attempt.gatewayPaymentId)}`, { method: 'GET' });
    if (data.id !== attempt.gatewayPaymentId || data.simulated !== true || data.environment !== 'staging') {
      throw new Error('Resposta de consulta do staging inválida');
    }
    // A documentação diz que este GET não consulta nem persiste o estado criado.
    return PaymentStatus.pending;
  }

  verifyWebhookSignature(): boolean { return false; }

  parseWebhook(): GatewayWebhook {
    throw new UnauthorizedException('Webhook de staging não autenticável pela documentação disponível');
  }
}
