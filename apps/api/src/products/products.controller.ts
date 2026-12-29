import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const products = await this.prisma.product.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, slug: true, name: true, description: true, priceCents: true },
    });
    return products.map(({ priceCents, ...product }) => ({ ...product, price_cents: priceCents }));
  }

  @Get(':id')
  async find(@Param('id') id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, active: true },
      select: { id: true, slug: true, name: true, description: true, priceCents: true },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    const { priceCents, ...rest } = product;
    return { ...rest, price_cents: priceCents };
  }
}
