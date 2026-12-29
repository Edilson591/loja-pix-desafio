import type { Attempt } from '../../api';
import { money } from '../../format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function PixDetails({ attempt, amount, copied, copy }: { attempt: Attempt; amount: number; copied: boolean; copy: () => void }) {
  const qr = attempt.qr_code && /^(data:image\/|https?:\/\/)/i.test(attempt.qr_code) ? attempt.qr_code : null;
  return <Card className="pix"><strong className="price">Total a pagar · {money(amount)}</strong>{attempt.gateway === 'mock' && <p className="mock-note">Pagamento simulado: os dados Pix não têm valor real.</p>}{qr && <><img className="qr" src={qr} alt="QR Code Pix para pagamento" /><p>Escaneie o QR Code no aplicativo do banco.</p></>}{attempt.pix_copy_paste && <><p className="label">PIX COPIA E COLA</p><p className="pix-code">{attempt.pix_copy_paste}</p><Button variant="secondary" onClick={copy}>{copied ? '✓ Código copiado' : 'Copiar código Pix'}</Button><span className="sr-only" role="status">{copied ? 'Código Pix copiado.' : ''}</span></>}{attempt.expires_at && <p>Válido até {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(attempt.expires_at))}</p>}{!qr && !attempt.pix_copy_paste && <p role="status">Aguardando os dados de pagamento.</p>}</Card>;
}
