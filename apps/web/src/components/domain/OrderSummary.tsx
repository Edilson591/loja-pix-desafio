import type { Product } from '../../api';
import { money } from '../../format';
import { Card } from '../ui/Card';

export function OrderSummary({ product }: { product: Product }) {
  return <Card as="aside" className="summary"><p className="label">RESUMO DO PEDIDO</p><h2>{product.name}</h2><strong className="price">Total · {money(product.price_cents)}</strong></Card>;
}
