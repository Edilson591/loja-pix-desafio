import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';

export function CheckoutForm({ submit, busy, error }: { submit: (name: string, email: string) => void; busy: boolean; error: string }) {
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
  return <form className="checkout-form" onSubmit={handleSubmit} noValidate>
    <Field ref={nameInput} id="name" label="Nome completo" error={errors.name} autoComplete="name" maxLength={200} value={name} onChange={e => setName(e.target.value)} />
    <Field ref={emailInput} id="email" label="E-mail" error={errors.email} type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com" />
    {error && <p className="error" role="alert">{error}</p>}<Button disabled={busy}>{busy ? 'Gerando Pix…' : 'Pagar com Pix'}</Button>{busy && <p role="status">Aguarde. Estamos preparando seu pagamento.</p>}
  </form>;
}
