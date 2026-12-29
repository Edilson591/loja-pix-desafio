# SPEC 03 — Pedidos

## Objetivo
Criar e consultar pedidos com valor calculado no servidor e regras explícitas de estado.

## Dependência
SPEC 02 concluída.

## Dados
Criar migration para `orders`: `id`, `product_id`, `customer_name`, `customer_email`, `amount_cents`, `status`, `access_code` opcional, `expires_at`, `created_at` e `updated_at`. Estados: `pending`, `paid`, `failed`, `cancelled`, `expired`. Definir `expires_at` na criação como o instante de criação mais duas horas, em UTC.

## Regras
- O cliente envia apenas `product_id`, nome e e-mail. Validar dados, inclusive e-mail e nome não vazio, e exigir produto ativo.
- Copiar o preço atual do produto para `amount_cents` no servidor; o valor do pedido não muda se o preço do produto mudar depois. Rejeitar campos inesperados, incluindo preço.
- Centralizar transições: `pending` pode ir para `paid`, `failed`, `cancelled` ou `expired`; estados finais não mudam. Transição inválida retorna 409.
- `access_code` nasce vazio e só é gerado quando o pagamento é aprovado. A implementação de aprovação pertence à etapa de pagamento.
- Cada recusa confirmada conta uma vez. Ao atingir cinco tentativas recusadas, o pedido passa de `pending` para `failed`; antes disso, uma tentativa recusada ou expirada deixa o pedido pendente e permite outra tentativa enquanto o prazo não tiver terminado. Expirações de tentativas não contam como recusas.
- Ao atingir `expires_at`, um pedido ainda pendente passa para `expired` pelo processo em segundo plano da SPEC 05; uma tentativa pendente é marcada `expired` na mesma operação. Não criar nova tentativa nem aprovar pedido após o prazo, mesmo que o processo periódico ainda não tenha executado.
- A tentativa atual é a tentativa mais recentemente criada para o pedido; usar critério de desempate determinístico se necessário.
- Ao cancelar pedido com tentativa pendente, marcar a tentativa como `cancelled` na mesma transação, sem chamar o gateway nesta etapa.

## API
- `POST /api/v1/orders`: valida entrada e cria pedido pendente. Produto inexistente retorna 404; produto inativo ou dados inválidos, 400.
- `GET /api/v1/orders/:id`: retorna pedido e, quando existir, tentativa atual; não altera dados nem consulta gateway. Pedido inexistente retorna 404.
- `POST /api/v1/orders/:id/cancel`: cancela pedido pendente dentro do prazo e sua tentativa pendente; estado final ou prazo atingido retorna 409 e identificador inexistente retorna 404.
- Respostas de erro seguem `{ statusCode, error, message }`.

## Critérios de aceite
- [ ] Valor persistido vem do banco, independentemente da entrada do cliente.
- [ ] Validação rejeita dados inválidos, campos extras e produtos inativos.
- [ ] Todas as transições válidas e inválidas da máquina de estados são verificadas por testes unitários.
- [ ] Consulta é somente leitura; cancelamento de estado final responde 409.
- [ ] A quinta recusa encerra o pedido como `failed`; o prazo de duas horas encerra pedido pendente como `expired`.
- [ ] A tentativa atual é a mais recente e o cancelamento atualiza pedido e tentativa pendente atomicamente.
- [ ] Migration, lint, build e testes pertinentes passam.
