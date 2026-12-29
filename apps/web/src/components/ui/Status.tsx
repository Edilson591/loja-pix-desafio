export type Badge = 'Pendente' | 'Aprovado' | 'Recusado' | 'Expirado' | 'Cancelado';

export function Status({ value }: { value: Badge }) {
  const styles: Record<Badge, string> = { Pendente: 'pending', Aprovado: 'approved', Recusado: 'declined', Expirado: 'expired', Cancelado: 'cancelled' };
  return <span className={`badge ${styles[value]}`}>{value}</span>;
}
