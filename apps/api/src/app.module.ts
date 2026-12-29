import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma.service';
import { ProductsController } from './products/products.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { MockGateway } from './payments/mock.gateway';

@Module({ controllers: [HealthController, ProductsController, OrdersController, PaymentsController], providers: [PrismaService, OrdersService, PaymentsService, MockGateway] })
export class AppModule {}
