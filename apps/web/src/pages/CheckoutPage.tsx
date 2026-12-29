import type { Product } from '../api';
import { CheckoutForm } from '../components/domain/CheckoutForm';
import { OrderSummary } from '../components/domain/OrderSummary';
import { Heading } from '../components/ui/Heading';

export function CheckoutPage({ product, submit, busy, error }: { product: Product; submit: (name: string, email: string) => void; busy: boolean; error: string }) {
  return <main className="container checkout"><div className="checkout-heading"><Heading step="01 / DADOS" title="Finalizar compra">Preencha seus dados para gerar o Pix.</Heading></div>
    <OrderSummary product={product} /><CheckoutForm submit={submit} busy={busy} error={error} />
  </main>;
}
