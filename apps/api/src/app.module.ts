import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma.service';
import { ProductsController } from './products/products.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';

@Module({ controllers: [HealthController, ProductsController, OrdersController], providers: [PrismaService, OrdersService] })
export class AppModule {}
