import { PixDetails } from '../components/domain/PixDetails';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Heading } from '../components/ui/Heading';
import { Status, type Badge } from '../components/ui/Status';
import { useOrder } from '../hooks/useOrder';

export function OrderPage({ id, initialBusy, initialError, clearInitialError }: { id: string; initialBusy: boolean; initialError: boolean; clearInitialError: () => void }) {
  const { order, attempt, loadError, loading, networkError, paused, action, actionError, attemptFailed, copied, copy, runAction, reload, resume } = useOrder(id, initialBusy, initialError, clearInitialError);
  if (loading && !order) return <main className="container narrow"><p role="status">Carregando pedido…</p></main>;
  if (!order || loadError) return <main className="container narrow"><Heading step="ACOMPANHAMENTO" title={loadError === 'missing' ? 'Pedido não encontrado' : 'Não foi possível carregar'}>{loadError === 'missing' ? 'Confira o link e tente novamente.' : 'Confira sua conexão e tente novamente.'}</Heading>{loadError !== 'missing' && <Button onClick={reload}>Tentar novamente</Button>}</main>;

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
  return <main className="container narrow"><Heading step={isFinal || badge !== 'Pendente' ? '03 / RESULTADO' : '02 / PAGAMENTO'} title={title}>{description}</Heading><Status value={badge} />
    {order.status === 'paid' && order.access_code && <Card className="access"><p className="label">SEU CÓDIGO DE ACESSO</p><strong>{order.access_code}</strong><p>Guarde este código para acessar seu produto.</p></Card>}
    {waiting && <PixDetails attempt={attempt} amount={order.amount_cents} copied={copied} copy={() => void copy()} />}
    {waiting && <p role="status">{networkError ? 'Não foi possível atualizar agora. Tentaremos novamente em instantes.' : paused ? 'O acompanhamento automático atingiu o limite de 2 minutos.' : 'Aguardando pagamento. A atualização é automática.'}</p>}
    {paused && waiting && <Button onClick={resume}>Verificar novamente</Button>}
    {actionError && <p className="error" role="alert">{actionError}</p>}
    {!isFinal && (initialError || attemptFailed || !attempt || attempt.status === 'declined' || attempt.status === 'expired') && !initialBusy && <Button disabled={action} onClick={() => void runAction('attempt')}>{action ? 'Gerando Pix…' : attempt?.status === 'expired' ? 'Gerar novo Pix' : 'Tentar novamente'}</Button>}
    {!isFinal && <Button variant="secondary" disabled={action || initialBusy} onClick={() => void runAction('cancel')}>{action ? 'Aguarde…' : 'Cancelar pedido'}</Button>}
  </main>;
}
