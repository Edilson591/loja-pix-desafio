import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, money, type Order, type Product } from './api';

type Route = { page: 'store' } | { page: 'checkout'; product: Product } | { page: 'order'; id: string };
type Badge = 'Pendente' | 'Aprovado' | 'Recusado' | 'Expirado' | 'Cancelado';
const routeFromUrl = (): Route => {
  const match = window.location.pathname.match(/^\/pedidos\/([^/]+)\/?$/);
  return match ? { page: 'order', id: decodeURIComponent(match[1]) } : { page: 'store' };
};

function Header() {
  return <header className="header"><span className="brand">LOJA DIGITAL</span><span className="header-note">PAGAMENTO VIA PIX</span></header>;
}
function Heading({ step, title, children }: { step: string; title: string; children?: React.ReactNode }) {
  return <div className="heading"><p className="eyebrow">{step}</p><h1 tabIndex={-1}>{title}</h1>{children && <p className="intro">{children}</p>}</div>;
}
function Status({ value }: { value: Badge }) {
  const styles: Record<Badge, string> = { Pendente: 'pending', Aprovado: 'approved', Recusado: 'declined', Expirado: 'expired', Cancelado: 'cancelled' };
  return <span className={`badge ${styles[value]}`}>{value}</span>;
}
function Store({ select }: { select: (p: Product) => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [state, setState] = useState<'loading' | 'error' | 'ready'>('loading');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    api.products().then(data => { if (active) { setProducts(data); setState('ready'); } }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [reload]);
  return <main className="container store"><Heading step="PRODUTOS DIGITAIS" title="Conhecimento para ir mais longe">Escolha um produto e pague pelo Pix.</Heading>
    {state === 'loading' && <div><p role="status">Carregando produtos…</p><div className="product-grid loading-grid" aria-hidden="true">{[0, 1, 2].map(item => <div className="card skeleton" key={item}><span /><span /><span /></div>)}</div></div>}
    {state === 'error' && <section className="notice" role="alert"><h2>Não foi possível carregar os produtos</h2><p>Confira sua conexão e tente novamente.</p><button onClick={() => { setState('loading'); setReload(n => n + 1); }}>Tentar novamente</button></section>}
    {state === 'ready' && products.length === 0 && <section className="notice"><h2>Nenhum produto disponível</h2><p>Ainda não há produtos disponíveis por aqui.</p></section>}
    {state === 'ready' && <div className="product-grid">{products.map(product => <article className="card product" key={product.id}><p className="eyebrow">{product.slug === 'ebook' ? 'E-BOOK' : product.slug === 'curso' ? 'CURSO' : product.slug === 'planilha-premium' ? 'PLANILHA PREMIUM' : 'PRODUTO DIGITAL'}</p><h2>{product.name}</h2><p>{product.description}</p><strong className="price">{money(product.price_cents)}</strong><button onClick={() => select(product)}>Comprar<span className="sr-only"> {product.name}</span></button></article>)}</div>}
  </main>;
}

function Checkout({ product, submit, busy, error }: { product: Product; submit: (name: string, email: string) => void; busy: boolean; error: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({ name: '', email: '' });
  const nameInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next = { name: name.trim() ? '' : 'Informe seu nome completo.', email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? '' : 'Informe um e-mail válido.' };
    setErrors(next);
    if (next.name) nameInput.current?.focus();
    else if (next.email) emailInput.current?.focus();
    if (!next.name && !next.email) submit(name.trim(), email.trim());
  }
  return <main className="container checkout"><div className="checkout-heading"><Heading step="01 / DADOS" title="Finalizar compra">Preencha seus dados para gerar o Pix.</Heading></div>
    <aside className="card summary"><p className="label">RESUMO DO PEDIDO</p><h2>{product.name}</h2><strong className="price">Total · {money(product.price_cents)}</strong></aside>
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <div className="field"><label htmlFor="name">Nome completo</label><input ref={nameInput} id="name" autoComplete="name" maxLength={200} value={name} onChange={e => setName(e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} />{errors.name && <span className="field-error" id="name-error">{errors.name}</span>}</div>
      <div className="field"><label htmlFor="email">E-mail</label><input ref={emailInput} id="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} placeholder="seu@email.com" />{errors.email && <span className="field-error" id="email-error">{errors.email}</span>}</div>
      {error && <p className="error" role="alert">{error}</p>}<button disabled={busy}>{busy ? 'Gerando Pix…' : 'Pagar com Pix'}</button>{busy && <p role="status">Aguarde. Estamos preparando seu pagamento.</p>}
    </form></main>;
}

function OrderPage({ id, initialBusy, initialError, clearInitialError }: { id: string; initialBusy: boolean; initialError: boolean; clearInitialError: () => void }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loadError, setLoadError] = useState<'missing' | 'error' | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [action, setAction] = useState(false);
  const [actionError, setActionError] = useState('');
  const [attemptFailed, setAttemptFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const actionLock = useRef(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(null);
    api.order(id).then(data => { if (active) setOrder(data); }).catch(error => { if (active) setLoadError(error instanceof ApiError && error.status === 404 ? 'missing' : 'error'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reload]);

  const attempt = order?.current_attempt;
  const canPoll = order?.status === 'pending' && !!attempt && attempt.status === 'pending' && !initialBusy && !initialError && !attemptFailed && !action;
  useEffect(() => {
    if (!canPoll || paused) return;
    let active = true;
    let pending = false;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try { const result = await api.order(id, controller.signal); if (active) { setOrder(result); setNetworkError(false); } }
      catch { if (active) setNetworkError(true); }
      finally { pending = false; }
    }, 3_000);
    const limit = setTimeout(() => { active = false; controller.abort(); clearInterval(timer); setPaused(true); }, 120_000);
    return () => { active = false; controller.abort(); clearInterval(timer); clearTimeout(limit); };
  }, [id, canPoll, paused, cycle]);

  useEffect(() => { if (!initialBusy && !initialError) setReload(n => n + 1); }, [initialBusy, initialError]);

  const runAction = async (type: 'attempt' | 'cancel') => {
    if (actionLock.current) return;
    actionLock.current = true; setAction(true); setActionError(''); clearInitialError();
    try {
      if (type === 'attempt') { await api.attempt(id); setAttemptFailed(false); } else await api.cancel(id);
      setOrder(await api.order(id)); setPaused(false); setCycle(n => n + 1);
    } catch {
      if (type === 'attempt') setAttemptFailed(true);
      setActionError(type === 'attempt' ? 'Não foi possível gerar o Pix. Tente novamente.' : 'Não foi possível cancelar o pedido. Tente novamente.');
      try { setOrder(await api.order(id)); } catch { /* Preserve the last known state. */ }
    } finally { actionLock.current = false; setAction(false); }
  };

  const copy = async () => {
    if (!attempt?.pix_copy_paste) return;
    try { await navigator.clipboard.writeText(attempt.pix_copy_paste); setCopied(true); }
    catch { setActionError('Não foi possível copiar. Selecione o código e copie manualmente.'); }
  };
  if (loading && !order) return <main className="container narrow"><p role="status">Carregando pedido…</p></main>;
  if (!order || loadError) return <main className="container narrow"><Heading step="ACOMPANHAMENTO" title={loadError === 'missing' ? 'Pedido não encontrado' : 'Não foi possível carregar'}>{loadError === 'missing' ? 'Confira o link e tente novamente.' : 'Confira sua conexão e tente novamente.'}</Heading>{loadError !== 'missing' && <button onClick={() => setReload(n => n + 1)}>Tentar novamente</button>}</main>;

  const expired = Date.parse(order.expires_at) <= Date.now();
  const isFinal = order.status !== 'pending' || expired;
  let title = 'Pague com Pix'; let description = 'Use o app do seu banco para concluir o pagamento.'; let badge: Badge = 'Pendente';
  if (order.status === 'paid') { title = 'Pagamento aprovado'; description = 'Tudo certo! Seu acesso está disponível.'; badge = 'Aprovado'; }
  else if (order.status === 'failed') { title = 'Pedido encerrado'; description = 'O pedido foi encerrado após cinco tentativas recusadas.'; badge = 'Recusado'; }
  else if (order.status === 'cancelled') { title = 'Pedido cancelado'; description = 'Este pedido foi cancelado e não aceita novas tentativas.'; badge = 'Cancelado'; }
  else if (order.status === 'expired' || expired) { title = 'Pedido expirado'; description = 'O prazo do pedido terminou e não aceita novas tentativas.'; badge = 'Expirado'; }
  else if (attempt?.status === 'declined') { title = 'Pagamento recusado'; description = 'Você pode tentar novamente enquanto o pedido estiver pendente e no prazo.'; badge = 'Recusado'; }
  else if (attempt?.status === 'expired') { title = 'Pix expirado'; description = 'Gere outro Pix enquanto o pedido estiver pendente e no prazo.'; badge = 'Expirado'; }
  else if (initialBusy || action) { title = 'Gerando Pix'; description = 'Aguarde. Estamos preparando seu pagamento.'; }
  else if (initialError || attemptFailed || !attempt) { title = 'Não foi possível gerar o Pix'; description = 'Seu pedido foi criado. Tente gerar o pagamento novamente.'; }
  const waiting = !isFinal && attempt?.status === 'pending' && !initialError && !attemptFailed && !initialBusy;
  const qr = attempt?.qr_code && /^(data:image\/|https?:\/\/)/i.test(attempt.qr_code) ? attempt.qr_code : null;
  return <main className="container narrow"><Heading step={isFinal || badge !== 'Pendente' ? '03 / RESULTADO' : '02 / PAGAMENTO'} title={title}>{description}</Heading><Status value={badge} />
    {order.status === 'paid' && order.access_code && <section className="card access"><p className="label">SEU CÓDIGO DE ACESSO</p><strong>{order.access_code}</strong><p>Guarde este código para acessar seu produto.</p></section>}
    {waiting && <section className="card pix"><strong className="price">Total a pagar · {money(order.amount_cents)}</strong>{attempt.gateway === 'mock' && <p className="mock-note">Pagamento simulado: os dados Pix não têm valor real.</p>}{qr && <><img className="qr" src={qr} alt="QR Code Pix para pagamento" /><p>Escaneie o QR Code no aplicativo do banco.</p></>}{attempt.pix_copy_paste && <><p className="label">PIX COPIA E COLA</p><p className="pix-code">{attempt.pix_copy_paste}</p><button className="secondary" onClick={copy}>{copied ? '✓ Código copiado' : 'Copiar código Pix'}</button><span className="sr-only" role="status">{copied ? 'Código Pix copiado.' : ''}</span></>}{attempt.expires_at && <p>Válido até {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(attempt.expires_at))}</p>}{!qr && !attempt.pix_copy_paste && <p role="status">Aguardando os dados de pagamento.</p>}</section>}
    {waiting && <p role="status">{networkError ? 'Não foi possível atualizar agora. Tentaremos novamente em instantes.' : paused ? 'O acompanhamento automático atingiu o limite de 2 minutos.' : 'Aguardando pagamento. A atualização é automática.'}</p>}
    {paused && waiting && <button onClick={() => { setPaused(false); setCycle(n => n + 1); }}>Verificar novamente</button>}
    {actionError && <p className="error" role="alert">{actionError}</p>}
    {!isFinal && (initialError || attemptFailed || !attempt || attempt.status === 'declined' || attempt.status === 'expired') && !initialBusy && <button disabled={action} onClick={() => void runAction('attempt')}>{action ? 'Gerando Pix…' : attempt?.status === 'expired' ? 'Gerar novo Pix' : 'Tentar novamente'}</button>}
    {!isFinal && <button className="secondary" disabled={action || initialBusy} onClick={() => void runAction('cancel')}>{action ? 'Aguarde…' : 'Cancelar pedido'}</button>}
  </main>;
}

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
  return <><a className="skip-link" href="#conteudo">Pular para o conteúdo</a><Header /><div id="conteudo" tabIndex={-1}>{route.page === 'store' && <Store select={checkout} />}{route.page === 'checkout' && <Checkout product={route.product} submit={(name, email) => void create(route.product, name, email)} busy={busy} error={orderError} />}{route.page === 'order' && <OrderPage key={route.id} id={route.id} initialBusy={busy} initialError={initialError} clearInitialError={clearInitialError} />}</div></>;
}
