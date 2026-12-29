import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma.service';
import { ProductsController } from './products/products.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { MockGateway } from './payments/mock.gateway';
import { WebhookController } from './payments/webhook.controller';
import { ProductsService } from './products/products.service';
import { HealthService } from './health/health.service';
import { PAYMENT_GATEWAY } from './payments/payment-gateway';
import { JuntosSeFazGateway } from './payments/juntosefaz.gateway';

@Module({ controllers: [HealthController, ProductsController, OrdersController, PaymentsController, WebhookController], providers: [PrismaService, HealthService, ProductsService, OrdersService, PaymentsService, MockGateway, JuntosSeFazGateway, { provide: PAYMENT_GATEWAY, inject: [MockGateway, JuntosSeFazGateway], useFactory: (mock: MockGateway, staging: JuntosSeFazGateway) => {
  const selected = process.env.PAYMENT_GATEWAY ?? 'mock';
  if (selected === 'mock') return mock;
  if (selected === 'juntosefaz') return staging;
  throw new Error('PAYMENT_GATEWAY não suportado');
} }] })
export class AppModule {}
