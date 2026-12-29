import { BadGatewayException, ConflictException, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { OrderStatus, PaymentAttempt, PaymentStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service';
import { assertOrderTransition } from '../orders/order-state';
import { MockGateway } from './mock.gateway';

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
export class PaymentsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService, private readonly gateway: MockGateway) {}

  onApplicationBootstrap(): void {
    const gatewayName = process.env.PAYMENT_GATEWAY ?? 'mock';
    if (gatewayName !== 'mock') throw new Error('PAYMENT_GATEWAY não suportado');
    this.timer = setInterval(() => { void this.reconcile(); }, 3000);
    void this.reconcile();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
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
        if (existing) return existing;
        return tx.paymentAttempt.create({ data: { orderId, gateway: 'mock', idempotencyKey: randomUUID() } });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const existing = await this.prisma.paymentAttempt.findFirst({ where: { orderId, status: PaymentStatus.pending, order: { status: OrderStatus.pending, expiresAt: { gt: new Date() } } } });
      if (!existing) throw error;
      attempt = existing;
    }
    return presentAttempt(await this.ensureCreated(attempt));
  }

  private async ensureCreated(attempt: PaymentAttempt): Promise<PaymentAttempt> {
    if (attempt.gatewayPaymentId) return attempt;
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: attempt.orderId } });
    if (attempt.status !== PaymentStatus.pending || order.status !== OrderStatus.pending || order.expiresAt <= new Date()) {
      throw new ConflictException('Pedido não aceita pagamento');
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
      const pending = await this.prisma.paymentAttempt.findMany({ where: { status: PaymentStatus.pending } });
      for (const attempt of pending) {
        try {
          const ready = await this.ensureCreated(attempt);
          const order = await this.prisma.order.findUniqueOrThrow({ where: { id: ready.orderId } });
          const status = await this.gateway.getPayment(order, ready);
          if (status !== PaymentStatus.pending) await this.applyResult(ready.id, status);
        } catch (error) {
          this.logger.warn(`Falha ao reconciliar tentativa ${attempt.id}: ${error instanceof Error ? error.message : 'erro'}`);
        }
      }
    } catch (error) {
      this.logger.warn(`Falha na reconciliação: ${error instanceof Error ? error.message : 'erro'}`);
    } finally {
      this.running = false;
    }
  }

  private async applyResult(attemptId: string, status: PaymentStatus): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.paymentAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${attempt.orderId} FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({ where: { id: attempt.orderId } });
      const current = await tx.paymentAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      if (order.status !== OrderStatus.pending || order.expiresAt <= new Date() || current.status !== PaymentStatus.pending) return;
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
    });
  }
}
