# SPEC 04 — Pagamento Pix com mock

## Objetivo e dependências
Após as SPECs 02 e 03, criar tentativas Pix por meio de uma interface de gateway, com implementação mock selecionada por `PAYMENT_GATEWAY=mock`.

## Dados
Adicionar `payment_attempts`: `id`, `order_id`, `gateway`, `gateway_payment_id` opcional até a confirmação da criação no gateway, `method` (`pix`), `status` (`pending`, `approved`, `declined`, `expired`, `cancelled`), `qr_code` e `pix_copy_paste` opcionais, `idempotency_key` única, `raw_response` JSON opcional e timestamps. Registrar também o instante de expiração quando o gateway o fornecer, para a interface e a reconciliação. Enquanto a criação no gateway não for confirmada, a tentativa permanece `pending` em estado recuperável, identificável pela ausência de `gateway_payment_id`.

## Contrato e comportamento
- Criar interface `PaymentGateway` com operações para criar Pix, consultar pagamento e interpretar webhook; manter detalhes do provedor fora das regras de pedido.
- `POST /api/v1/orders/:id/payment-attempts` aceita pedido pendente, cria tentativa e retorna seus dados Pix. Pedido inexistente retorna 404; pedido final retorna 409.
- Caso já exista tentativa pendente válida, retornar a existente. Uma migration deve criar no PostgreSQL um **índice único parcial em `order_id` onde `status = 'pending'`**. Se requisições concorrentes disputarem a criação, a que perder no índice busca e retorna a tentativa existente, respeitando o estado recuperável abaixo. Persistir uma chave de idempotência única por pedido e tentativa e reutilizá-la em eventuais reenvios ao gateway.
- Após tentativa recusada ou expirada, uma nova chamada pode criar outra tentativa enquanto o pedido continuar pendente, dentro do prazo e abaixo do limite de cinco recusas. Na quinta recusa, o pedido passa a `failed`. Ao aprovar dentro do prazo, o pedido passa a `paid` e recebe código de acesso.
- Após o prazo do pedido, rejeitar novas tentativas com 409, mesmo antes da execução do processo periódico. A expiração do Pix informado pelo gateway não deve prolongar o prazo do pedido.
- O mock não agenda tarefas nem usa `setTimeout`. O job de reconciliação da SPEC 05 consulta a tentativa mock e, ao encontrar uma tentativa com pelo menos cinco segundos desde sua criação, aplica a regra: recusa se o e-mail contiver `recusa@`, expira se contiver `expira@`; caso contrário aprova. Assim, reiniciar a API não perde a simulação e o resultado percorre o mesmo processamento de reconciliação do gateway real. Documentar dados Pix simulados e não apresentá-los como pagamento real.
- Antes de chamar o gateway, gravar e confirmar no banco a tentativa `pending` com sua chave de idempotência. Em timeout ou falha de criação, mantê-la recuperável e responder 502 sem expor segredos. Reenvios e recuperação devem reutilizar a mesma tentativa e chave, nunca criar outra cobrança com nova chave enquanto o resultado for incerto. Uma requisição concorrente não deve tratar uma tentativa ainda sem confirmação como Pix pronto; deve informar que está em processamento ou permitir recuperação segura.
- A garantia de que o reenvio devolve a mesma cobrança depende do suporte do gateway à idempotência. Confirmar esse contrato na documentação do provedor; se não houver garantia, não reenviar automaticamente uma criação de resultado desconhecido sem antes consultar ou reconciliar de forma segura.

## Critérios de aceite
- [ ] Criar tentativa, repetir requisição e enviar requisições concorrentes não gera cobranças pendentes duplicadas.
- [ ] O índice único parcial impede diretamente no banco duas tentativas `pending` para o mesmo pedido.
- [ ] A chave de idempotência é persistida e reutilizada em reenvios da mesma tentativa.
- [ ] Timeout ou reinício durante a criação preserva tentativa recuperável e não causa nova cobrança com chave diferente.
- [ ] Mock reproduz aprovação, recusa e expiração; é possível criar outra tentativa enquanto o pedido estiver dentro do prazo e abaixo do limite de recusas.
- [ ] Pedidos finais não aceitam novas tentativas e erros do gateway são tratados.
- [ ] Testes pertinentes, lint e build passam; o README explica a simulação.
