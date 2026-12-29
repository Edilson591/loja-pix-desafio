import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Product } from './api';
import { Header } from './components/domain/Header';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderPage } from './pages/OrderPage';
import { StorePage } from './pages/StorePage';

type Route = { page: 'store' } | { page: 'checkout'; product: Product } | { page: 'order'; id: string };
const routeFromUrl = (): Route => {
  const match = window.location.pathname.match(/^\/pedidos\/([^/]+)\/?$/);
  return match ? { page: 'order', id: decodeURIComponent(match[1]) } : { page: 'store' };
};

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromUrl);
  const [busy, setBusy] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [initialError, setInitialError] = useState(false);
  const lock = useRef(false);
  useEffect(() => { const onPop = () => setRoute(routeFromUrl()); window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop); }, []);
  useEffect(() => { if (route.page === 'checkout') document.querySelector<HTMLHeadingElement>('main h1')?.focus(); }, [route]);
  const clearInitialError = useCallback(() => setInitialError(false), []);
  const checkout = (product: Product) => { setOrderError(''); setRoute({ page: 'checkout', product }); };
  const create = async (product: Product, name: string, email: string) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setOrderError(''); setInitialError(false);
    try {
      const order = await api.createOrder(product.id, name, email);
      window.history.pushState(null, '', `/pedidos/${encodeURIComponent(order.id)}`);
      setRoute({ page: 'order', id: order.id });
      try { await api.attempt(order.id); } catch { setInitialError(true); }
    } catch { setOrderError('Não foi possível criar o pedido. Confira seus dados e tente novamente.'); }
    finally { lock.current = false; setBusy(false); }
  };
  return <><a className="skip-link" href="#conteudo">Pular para o conteúdo</a><Header /><div id="conteudo" tabIndex={-1}>{route.page === 'store' && <StorePage select={checkout} />}{route.page === 'checkout' && <CheckoutPage product={route.product} submit={(name, email) => void create(route.product, name, email)} busy={busy} error={orderError} />}{route.page === 'order' && <OrderPage key={route.id} id={route.id} initialBusy={busy} initialError={initialError} clearInitialError={clearInitialError} />}</div></>;
}
