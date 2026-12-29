import { BadGatewayException, ConflictException, Inject, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { OrderStatus, PaymentAttempt, PaymentStatus, Prisma, WebhookEventStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service';
import { assertOrderTransition } from '../orders/order-state';
import { GatewayWebhook, PAYMENT_GATEWAY, PaymentGateway } from './payment-gateway';

export function presentAttempt(attempt: PaymentAttempt) {
  return {
    id: attempt.id, order_id: attempt.orderId, gateway: attempt.gateway,
    gateway_payment_id: attempt.gatewayPaymentId, method: attempt.method,
    status: attempt.status, qr_code: attempt.qrCode, pix_copy_paste: attempt.pixCopyPaste,
    expires_at: attempt.expiresAt, created_at: attempt.createdAt, updated_at: attempt.updatedAt,
    creation_pending: attempt.gatewayPaymentId === null,
  };
}

@Injectable()
export class PaymentsService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private inFlight?: Promise<void>;
  private intervalMs = 3000;
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService, @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  onApplicationBootstrap(): void {
    const gatewayName = process.env.PAYMENT_GATEWAY ?? 'mock';
    if (gatewayName !== this.gateway.name) throw new Error('PAYMENT_GATEWAY não suportado');
    this.intervalMs = Number(process.env.RECONCILIATION_INTERVAL_MS ?? 3000);
    if (!Number.isSafeInteger(this.intervalMs) || this.intervalMs < 1000) throw new Error('RECONCILIATION_INTERVAL_MS deve ser inteiro de pelo menos 1000');
    this.timer = setInterval(() => { this.schedule(); }, this.intervalMs);
    this.schedule();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.inFlight;
  }

  private schedule(): void {
    if (this.inFlight) return;
    this.inFlight = this.reconcile().finally(() => { this.inFlight = undefined; });
  }

  async acceptWebhook(event: GatewayWebhook): Promise<void> {
    try {
      await this.prisma.webhookEvent.create({ data: { gateway: this.gateway.name, eventId: event.event_id, payload: { ...event } } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    }
  }

  async create(orderId: string) {
    let attempt: PaymentAttempt;
    try {
      attempt = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
        const order = await tx.order.findUnique({ where: { id: orderId } });
        if (!order) throw new NotFoundException('Pedido não encontrado');
        if (order.status !== OrderStatus.pending || order.expiresAt <= new Date()) {
          throw new ConflictException('Pedido não aceita pagamento');
        }
        const existing = await tx.paymentAttempt.findFirst({ where: { orderId, status: PaymentStatus.pending } });
        if (existing) {
          if (existing.gateway !== this.gateway.name) throw new ConflictException('Tentativa pertence a outro gateway');
          return existing;
        }
        return tx.paymentAttempt.create({ data: { orderId, gateway: this.gateway.name, idempotencyKey: randomUUID() } });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const existing = await this.prisma.paymentAttempt.findFirst({ where: { orderId, gateway: this.gateway.name, status: PaymentStatus.pending, order: { status: OrderStatus.pending, expiresAt: { gt: new Date() } } } });
      if (!existing) throw error;
      attempt = existing;
    }
    return presentAttempt(await this.ensureCreated(attempt));
  }

  private async ensureCreated(attempt: PaymentAttempt): Promise<PaymentAttempt> {
    if (attempt.gateway !== this.gateway.name) throw new ConflictException('Tentativa pertence a outro gateway');
    if (attempt.gatewayPaymentId) return attempt;
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: attempt.orderId } });
    if (attempt.status !== PaymentStatus.pending || order.status !== OrderStatus.pending || order.expiresAt <= new Date()) {
      throw new ConflictException('Pedido não aceita pagamento');
    }
    if (!this.gateway.supportsIdempotentCreation) {
      const claimed = await this.prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, status: PaymentStatus.pending, gatewayPaymentId: null, creationStartedAt: null },
        data: { creationStartedAt: new Date() },
      });
      if (claimed.count === 0) return this.prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    }
    try {
      const payment = await this.gateway.createPixPayment(order, attempt);
      await this.prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, gatewayPaymentId: null, status: PaymentStatus.pending },
        data: { gatewayPaymentId: payment.id, pixCopyPaste: payment.pixCopyPaste, qrCode: payment.qrCode, expiresAt: payment.expiresAt },
      });
      return await this.prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    } catch {
      throw new BadGatewayException('Não foi possível criar o pagamento; tente novamente');
    }
  }

  async reconcile(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const expired = await this.prisma.order.findMany({ where: { status: OrderStatus.pending, expiresAt: { lte: new Date() } }, select: { id: true }, take: 100 });
      for (const order of expired) await this.expireOrder(order.id);
      const events = await this.prisma.webhookEvent.findMany({
        where: { OR: [
          { status: WebhookEventStatus.received },
          { status: WebhookEventStatus.failed, updatedAt: { lte: new Date(Date.now() - this.intervalMs) } },
        ] },
        orderBy: { createdAt: 'asc' }, take: 100,
      });
      for (const event of events) await this.processWebhook(event.id);
      const pending = await this.prisma.paymentAttempt.findMany({ where: { status: PaymentStatus.pending, gateway: this.gateway.name } });
      for (const attempt of pending) {
        try {
          const ready = await this.ensureCreated(attempt);
          if (!ready.gatewayPaymentId) continue;
          const order = await this.prisma.order.findUniqueOrThrow({ where: { id: ready.orderId } });
          const status = await this.gateway.getPayment(order, ready);
          if (status !== PaymentStatus.pending) await this.applyResult(ready.id, status);
        } catch {
          this.logger.warn(JSON.stringify({ message: 'Falha ao reconciliar tentativa', attemptId: attempt.id, orderId: attempt.orderId }));
        }
      }
    } catch {
      this.logger.warn(JSON.stringify({ message: 'Falha na reconciliação' }));
    } finally {
      this.running = false;
    }
  }

  private async expireOrder(orderId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order || order.status !== OrderStatus.pending || order.expiresAt > new Date()) return;
      assertOrderTransition(order.status, OrderStatus.expired);
      await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.expired } });
      await tx.paymentAttempt.updateMany({ where: { orderId, status: PaymentStatus.pending }, data: { status: PaymentStatus.expired } });
    });
  }

  async processWebhook(eventId: string): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM webhook_events WHERE id = ${eventId} FOR UPDATE`;
        const event = await tx.webhookEvent.findUnique({ where: { id: eventId } });
        if (!event || ![WebhookEventStatus.received, WebhookEventStatus.failed].includes(event.status as 'received' | 'failed')) return;
        const payload = event.payload as unknown as GatewayWebhook;
        const matches = await tx.paymentAttempt.findMany({ where: { gateway: event.gateway, gatewayPaymentId: payload.gateway_payment_id }, take: 2 });
        if (matches.length !== 1) {
          await tx.webhookEvent.update({ where: { id: eventId }, data: { status: WebhookEventStatus.needs_review, attemptCount: { increment: 1 }, lastError: 'Pagamento desconhecido ou ambíguo' } });
          return;
        }
        const result = await this.applyResultInTransaction(tx, matches[0].id, payload.status as PaymentStatus);
        await tx.webhookEvent.update({ where: { id: eventId }, data: {
          status: result ? WebhookEventStatus.processed : WebhookEventStatus.needs_review,
          attemptCount: { increment: 1 }, lastError: result ? null : 'Resultado conflitante ou tardio',
          processedAt: result ? new Date() : null,
        } });
      });
    } catch {
      this.logger.warn(JSON.stringify({ message: 'Falha ao processar evento', eventId }));
      await this.prisma.webhookEvent.updateMany({ where: { id: eventId, status: { in: [WebhookEventStatus.received, WebhookEventStatus.failed] } }, data: { status: WebhookEventStatus.failed, attemptCount: { increment: 1 }, lastError: 'Falha ao processar evento' } });
      await this.prisma.webhookEvent.updateMany({ where: { id: eventId, status: WebhookEventStatus.failed, attemptCount: { gte: 5 } }, data: { status: WebhookEventStatus.needs_review } });
    }
  }

  private async applyResult(attemptId: string, status: PaymentStatus): Promise<void> {
    await this.prisma.$transaction(async (tx) => { await this.applyResultInTransaction(tx, attemptId, status); });
  }

  private async applyResultInTransaction(tx: Prisma.TransactionClient, attemptId: string, status: PaymentStatus): Promise<boolean> {
      const attempt = await tx.paymentAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${attempt.orderId} FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({ where: { id: attempt.orderId } });
      const current = await tx.paymentAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      if (current.status === status && (status !== PaymentStatus.approved || order.status === OrderStatus.paid)) return true;
      if (order.status !== OrderStatus.pending || order.expiresAt <= new Date() || current.status !== PaymentStatus.pending) return false;
      await tx.paymentAttempt.update({ where: { id: attemptId }, data: { status } });
      if (status === PaymentStatus.approved) {
        assertOrderTransition(order.status, OrderStatus.paid);
        await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.paid, accessCode: randomUUID() } });
      } else if (status === PaymentStatus.declined) {
        const count = await tx.paymentAttempt.count({ where: { orderId: order.id, status: PaymentStatus.declined } });
        if (count >= 5) {
          assertOrderTransition(order.status, OrderStatus.failed);
          await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.failed } });
        }
      }
      return true;
  }
}
