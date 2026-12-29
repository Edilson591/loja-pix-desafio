import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma.service';
import { ProductsController } from './products/products.controller';

@Module({ controllers: [HealthController, ProductsController], providers: [PrismaService] })
export class AppModule {}
