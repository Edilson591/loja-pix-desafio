import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Order, OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { CreateOrderDto } from './create-order.dto';
import { assertOrderTransition } from './order-state';

function present(order: Order) {
  return {
    id: order.id,
    product_id: order.productId,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    amount_cents: order.amountCents,
    status: order.status,
    access_code: order.accessCode,
    expires_at: order.expiresAt,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
    current_attempt: null,
  };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateOrderDto) {
    const product = await this.prisma.product.findUnique({ where: { id: input.product_id } });
    if (!product) throw new NotFoundException('Produto não encontrado');
    if (!product.active) throw new BadRequestException('Produto inativo');
    const now = new Date();
    const order = await this.prisma.order.create({
      data: {
        productId: product.id,
        customerName: input.customer_name,
        customerEmail: input.customer_email,
        amountCents: product.priceCents,
        createdAt: now,
        expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      },
    });
    return present(order);
  }

  async find(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return present(order);
  }

  async cancel(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw new NotFoundException('Pedido não encontrado');
      assertOrderTransition(order.status, OrderStatus.cancelled);
      const result = await tx.order.updateMany({
        where: { id, status: OrderStatus.pending, expiresAt: { gt: new Date() } },
        data: { status: OrderStatus.cancelled },
      });
      if (result.count !== 1) throw new ConflictException('Pedido não pode ser cancelado');
      return present(await tx.order.findUniqueOrThrow({ where: { id } }));
    });
  }
}
