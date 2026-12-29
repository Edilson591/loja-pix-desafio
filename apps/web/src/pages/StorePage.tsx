import { useEffect, useState } from 'react';
import { api, type Product } from '../api';
import { ProductCard } from '../components/domain/ProductCard';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Heading } from '../components/ui/Heading';

export function StorePage({ select }: { select: (product: Product) => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    api.products().then(data => { if (active) { setProducts(data); setState('ready'); } }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [reload]);
  return <main className="container store"><Heading step="PRODUTOS DIGITAIS" title="Conhecimento para ir mais longe">Escolha um produto e pague pelo Pix.</Heading>
    {state === 'loading' && <div><p role="status">Carregando produtos…</p><div className="product-grid loading-grid" aria-hidden="true">{[0, 1, 2].map(item => <Card as="div" className="skeleton" key={item}><span /><span /><span /></Card>)}</div></div>}
    {state === 'error' && <section className="notice" role="alert"><h2>Não foi possível carregar os produtos</h2><p>Confira sua conexão e tente novamente.</p><Button onClick={() => { setState('loading'); setReload(n => n + 1); }}>Tentar novamente</Button></section>}
    {state === 'ready' && products.length === 0 && <section className="notice"><h2>Nenhum produto disponível</h2><p>Ainda não há produtos disponíveis por aqui.</p></section>}
    {state === 'ready' && <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} select={select} />)}</div>}
  </main>;
}
