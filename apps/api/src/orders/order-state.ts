import { ConflictException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (from !== OrderStatus.pending || to === OrderStatus.pending) {
    throw new ConflictException('Transição de pedido inválida');
  }
}
