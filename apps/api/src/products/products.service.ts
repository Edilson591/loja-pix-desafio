import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const products = await this.prisma.product.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, slug: true, name: true, description: true, priceCents: true },
    });
    return products.map(({ priceCents, ...product }) => ({ ...product, price_cents: priceCents }));
  }

  async find(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, active: true },
      select: { id: true, slug: true, name: true, description: true, priceCents: true },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    const { priceCents, ...rest } = product;
    return { ...rest, price_cents: priceCents };
  }
}
