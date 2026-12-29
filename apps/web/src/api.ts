export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
}

export interface Attempt {
  status: 'pending' | 'approved' | 'declined' | 'expired' | 'cancelled';
  qr_code: string | null;
  pix_copy_paste: string | null;
  expires_at: string | null;
  gateway: string;
  creation_pending?: boolean;
}

export interface Order {
  id: string;
  product_id: string;
  amount_cents: number;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired';
  access_code: string | null;
  expires_at: string;
  current_attempt: Attempt | null;
}

export class ApiError extends Error {
  constructor(public status: number) { super('Não foi possível concluir a solicitação.'); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = import.meta.env.VITE_API_URL as string | undefined;
  if (!base) throw new Error('Configure VITE_API_URL para conectar à loja.');
  const response = await fetch(`${base.replace(/\/$/, '')}${path}`, init);
  if (!response.ok) throw new ApiError(response.status);
  return response.json() as Promise<T>;
}

export const api = {
  products: () => request<Product[]>('/products'),
  createOrder: (product_id: string, customer_name: string, customer_email: string) =>
    request<Order>('/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id, customer_name, customer_email }) }),
  order: (id: string, signal?: AbortSignal) => request<Order>(`/orders/${encodeURIComponent(id)}`, { signal }),
  attempt: (id: string) => request<Attempt>(`/orders/${encodeURIComponent(id)}/payment-attempts`, { method: 'POST' }),
  cancel: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
};

export const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
