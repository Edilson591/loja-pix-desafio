# SPEC 05 — Webhook e reconciliação

## Objetivo
Processar resultados de pagamento de forma idempotente e recuperar notificações perdidas sem alterar dados durante o polling.

## Dependência
SPEC 04 concluída.

## Processamento
- Criar `webhook_events`: `id`, `gateway`, `event_id`, `payload` JSON, `status` (`received`, `processed`, `failed`, `needs_review`), `attempt_count` com valor inicial zero, `last_error` opcional e `processed_at` opcional; aplicar unicidade composta de gateway e event_id. Incrementar o contador em cada tentativa de processamento, registrar erro na falha e preencher `processed_at` apenas após processamento bem-sucedido.
- `POST /api/v1/webhooks/payment` valida assinatura ou origem conforme o gateway configurado antes de aceitar o evento. Se o provedor assinar o payload, validar a assinatura sobre os bytes originais do corpo, preservados antes do parse JSON; não reconstruir o corpo a partir do objeto convertido. Documentar como o mock é autenticado em desenvolvimento; não criar bypass de autenticação para o gateway real.
- Se um evento autenticado informar `gateway_payment_id` desconhecido, persistir o evento com status `needs_review`, responder HTTP 200 e não aplicar efeito ao pedido ou à tentativa. Registrar contexto suficiente para análise, sem segredos. Enquanto a criação de uma tentativa estiver em resultado incerto, investigar a possível associação antes de descartar o evento; não associar pagamentos por suposição.
- Registrar o evento e processar seu efeito com atomicidade e tratamento de concorrência; repetição do mesmo evento retorna sucesso sem aplicar o efeito novamente. Falhas devem permitir reprocessamento, sem marcar evento como processado prematuramente.
- Confirmar que a tentativa pertence ao pagamento informado. Aprovação dentro do prazo altera tentativa e pedido para pagos e gera código de acesso uma única vez. Recusa encerra a tentativa e, na quinta recusa confirmada, encerra o pedido como `failed`; antes disso, mantém o pedido pendente. Expiração de tentativa mantém o pedido pendente enquanto seu próprio prazo não tiver terminado.
- Eventos atrasados ou conflitantes não podem reverter pedido final nem liberar acesso após cancelamento. Registrar e documentar o tratamento de conflitos.
- Responder rapidamente; se houver processamento assíncrono, persistir o evento antes de confirmar recebimento e garantir recuperação após reinício.

## Reconciliação
- Processo em segundo plano consulta periodicamente o gateway para tentativas pendentes acima de um intervalo configurável e aplica resultados pelo mesmo processamento seguro usado no webhook.
- Para o mock, a consulta determina o resultado a partir do e-mail e do tempo decorrido desde a criação persistida da tentativa, sem temporizador em memória; após reiniciar a API, o job continua capaz de concluir a simulação.
- Recuperar também criações de gateway interrompidas conforme a SPEC 04, usando a tentativa e chave persistidas e respeitando as garantias de idempotência do provedor.
- Reprocessar eventos `failed` com política de intervalo e limite de tentativas documentada; após esgotar o limite, marcá-los `needs_review`. Garantir que somente um processamento do mesmo evento ocorra por vez e que a atualização de estado e contador seja persistida, inclusive em caso de erro.
- O mesmo processo expira pedidos pendentes ao atingir `expires_at`, marcando também como `expired` qualquer tentativa pendente, atomicamente. Validar o prazo ao processar pagamentos e criar tentativas para não depender do momento da próxima execução do processo.
- Cancelamento local não cancela a cobrança no gateway nesta etapa. Uma aprovação recebida depois do cancelamento ou do prazo não libera acesso nem reverte o pedido; registrar o conflito para tratamento operacional e documentar essa limitação.
- `GET /api/v1/orders/:id` é leitura pura do banco: não chama gateway nem altera estados.
- O processo deve impedir sobreposição indevida, tratar erros do gateway e encerrar junto com a aplicação. No mock, a reconciliação permite observar os resultados simulados.

## Critérios de aceite
- [ ] Eventos duplicados e concorrentes não duplicam efeitos nem código de acesso.
- [ ] Falha de processamento permite nova tentativa; evento não é perdido após confirmação.
- [ ] Evento autenticado com pagamento desconhecido é gravado como `needs_review`, recebe HTTP 200 e não altera pedidos ou tentativas.
- [ ] Estado, contador, último erro e `processed_at` refletem o processamento; o job reprocessa falhas e encaminha falhas esgotadas para análise.
- [ ] Quando aplicável, assinatura é verificada usando os bytes originais do corpo antes do parse JSON.
- [ ] Sem webhook, o processo em segundo plano reconcilia uma tentativa pendente.
- [ ] GET repetido não altera dados nem consulta gateway.
- [ ] Eventos tardios não revertem estados finais; testes de integração cobrem aprovação e recusa.
- [ ] Cinco recusas confirmadas levam a `failed`; o prazo leva a `expired` e encerra atomicamente a tentativa pendente.
