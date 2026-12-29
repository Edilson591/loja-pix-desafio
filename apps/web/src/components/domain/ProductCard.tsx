import type { Product } from '../../api';
import { money } from '../../format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function ProductCard({ product, select }: { product: Product; select: (product: Product) => void }) {
  const category = product.slug === 'ebook' ? 'E-BOOK' : product.slug === 'curso' ? 'CURSO' : product.slug === 'planilha-premium' ? 'PLANILHA PREMIUM' : 'PRODUTO DIGITAL';
  return <Card as="article" className="product"><p className="eyebrow">{category}</p><h2>{product.name}</h2><p>{product.description}</p><strong className="price">{money(product.price_cents)}</strong><Button onClick={() => select(product)}>Comprar<span className="sr-only"> {product.name}</span></Button></Card>;
}
