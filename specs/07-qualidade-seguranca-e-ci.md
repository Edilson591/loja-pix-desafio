# SPEC 07 — Qualidade, segurança e CI

## Objetivo
Consolidar a segurança básica e os testes do fluxo, ampliando a CI mínima da SPEC 01.

## Segurança e observabilidade
- Revisar os alertas identificados por `npm audit` na SPEC 01, distinguindo dependências de produção e desenvolvimento. O audit com `--omit=dev` também apontou vulnerabilidades, portanto não presumir que sejam apenas de ferramentas de desenvolvimento. Avaliar atualizações compatíveis sem usar `npm audit fix --force`; documentar os alertas que restarem como limitações conhecidas.
- Configurar Helmet, CORS restrito à origem configurada do front-end e validação de entrada com rejeição de campos inesperados.
- Aplicar rate limit de **30 requisições por minuto por IP** aos POSTs do cliente de criação de pedido e tentativa de pagamento. Proteger também os demais POSTs do cliente, como cancelamento, com o mesmo limite. O polling via GET não entra nesse limite.
- O endpoint de webhook fica fora desse rate limit para aceitar rajadas e reenvios legítimos; protegê-lo pela validação de assinatura ou origem conforme o gateway, como definido na SPEC 05.
- Segredos de gateway permanecem no ambiente da API. Não registrar tokens nem dados sensíveis desnecessários.
- Padronizar erros como `{ statusCode, error, message }`, usando HTTP adequado, sem stack trace na resposta. Registrar erros no servidor com contexto e identificador do pedido quando disponível.

## Testes
- Usar Vitest para testes unitários e Supertest para integração da API com banco de teste isolado.
- Cobrir máquina de estados, valor obtido do produto, idempotência de criação de tentativa e processamento repetido de webhook.
- Cobrir integração: criar pedido, criar Pix mock, aprovar e verificar código; recusar e criar nova tentativa; impedir pagamento de pedido já pago; testar cancelamento e eventos duplicados.
- Verificar comportamento de concorrência pertinente para impedir tentativas pendentes duplicadas e efeitos duplicados de webhook.
- Isolar banco de teste do banco de desenvolvimento e documentar como criá-lo, migrá-lo e executar os testes. Antes de qualquer migration, limpeza ou outra operação da suíte, recusar a execução se o nome do banco configurado não terminar em `_test`; conferir essa condição também no ambiente da CI.

## CI
Em cada push, executar lint, testes e build das duas aplicações conforme os scripts disponíveis, com PostgreSQL de teste isolado para os testes de integração. A CI deve falhar quando uma verificação falhar.

## Critérios de aceite
- [ ] Testes descritos passam localmente e no GitHub Actions.
- [ ] Validações, CORS, Helmet, rate limit e erros padronizados estão configurados e verificáveis.
- [ ] POSTs do cliente respeitam o limite de 30 por minuto por IP; polling e webhook não são bloqueados por esse limite, e o webhook exige validação conforme o gateway.
- [ ] Banco de teste não compartilha dados com desenvolvimento; README documenta execução.
- [ ] A suíte recusa rodar antes de qualquer operação no banco quando o nome configurado não termina em `_test`.
