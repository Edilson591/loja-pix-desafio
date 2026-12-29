# Loja Pix

Loja de produtos digitais em desenvolvimento, com catálogo disponível pela API.

## Pré-requisitos

- Node.js 20 ou superior e npm.
- Docker Desktop com Docker Compose.
- Portas 3000 (API), 5173 (web) e 5432 (PostgreSQL) disponíveis.

## Configuração local

Copie `.env.example` da raiz para `.env`, `apps/api/.env.example` para `apps/api/.env` e `apps/web/.env.example` para `apps/web/.env`. Os valores são exemplos para desenvolvimento local. Ajuste a URL da API caso altere as credenciais do PostgreSQL. Nunca versione arquivos `.env` reais.

Instale as dependências separadamente, a partir da raiz:

```sh
npm --prefix apps/api install
npm --prefix apps/web install
docker compose up -d
npm --prefix apps/api run db:migrate
npm --prefix apps/api run db:seed
```

Em dois terminais, execute:

```sh
npm run dev:api
```

```sh
npm run dev:web
```

Abra `http://localhost:5173`. A saúde da API está em `http://localhost:3000/api/v1/health`: retorna 200 com banco disponível e 503 quando indisponível. O banco mantém dados no volume Docker `postgres_data`.

Os produtos ativos estão disponíveis em `GET http://localhost:3000/api/v1/products` e `GET http://localhost:3000/api/v1/products/:id`. Os preços são inteiros em centavos. A migration cria a tabela e a constraint de preço; o seed cria ou atualiza os três produtos pelo slug e pode ser executado novamente sem duplicá-los. A vitrine ainda será implementada em etapa posterior.

Para criar um pedido, envie `POST /api/v1/orders` com JSON contendo apenas `product_id`, `customer_name` e `customer_email`. Consulte com `GET /api/v1/orders/:id` e cancele um pedido pendente dentro do prazo com `POST /api/v1/orders/:id/cancel`. O preço é copiado do produto no servidor e o prazo é de duas horas.

Com `PAYMENT_GATEWAY=mock`, `POST /api/v1/orders/:id/payment-attempts` cria uma tentativa Pix simulada. O código retornado é fictício, não é um Pix válido e não movimenta dinheiro. O processo em segundo plano consulta a tentativa depois de aproximadamente cinco segundos: e-mails contendo `recusa@` resultam em recusa, `expira@` em expiração e os demais em aprovação. Repetir a criação retorna a tentativa pendente; após falha de criação, a mesma chave é reutilizada na recuperação. O mock é determinístico e não depende de temporizador em memória. O cancelamento é local e não cancela cobranças de um gateway externo.

O webhook de desenvolvimento `POST /api/v1/webhooks/payment` aceita eventos mock JSON com `event_id`, `gateway_payment_id` e `status` (`approved`, `declined` ou `expired`). Configure `MOCK_WEBHOOK_SECRET` apenas no ambiente da API e envie no cabeçalho `x-mock-signature` o HMAC-SHA256 hexadecimal dos bytes exatos do corpo, usando esse segredo. A assinatura é validada antes de interpretar o JSON; sem segredo configurado, o webhook rejeita requisições. Esse contrato é somente do mock, não uma afirmação sobre a assinatura do gateway real.

Eventos autenticados são persistidos antes da resposta HTTP 200 e processados em segundo plano. O job executa a cada três segundos por padrão, ajustáveis via `RECONCILIATION_INTERVAL_MS` (mínimo 1000 ms); falhas são retomadas após pelo menos esse intervalo, até cinco tentativas, quando passam para análise manual (`needs_review`). Pagamentos desconhecidos, ambíguos ou resultados conflitantes/tardios também são encaminhados para análise. O job expira pedidos fora do prazo e suas tentativas pendentes; o GET de acompanhamento continua somente de leitura. O cancelamento local não impede pagamento no gateway: cobranças aprovadas tardiamente exigem tratamento operacional e não liberam acesso automaticamente.

No PowerShell, se a política local bloquear `npm.ps1`, use `npm.cmd` no lugar de `npm`.

## Verificações

Na raiz, execute `npm run lint` e `npm run build`. Para formatar uma aplicação, use `npm --prefix apps/api run format` ou `npm --prefix apps/web run format`.

Para executar os testes unitários da máquina de estados, use `npm --prefix apps/api test`.

Para os testes de integração de webhook, crie um banco PostgreSQL dedicado cujo nome termine em `_test`, configure `DATABASE_URL` e um `MOCK_WEBHOOK_SECRET` de teste no ambiente da API, aplique as migrations e o seed nesse banco e inicie a API com essas mesmas variáveis. Em outro terminal com as mesmas variáveis, execute `npm --prefix apps/api run test:integration:webhook`. A suíte rejeita nomes de banco sem o sufixo `_test` e altera os dados do banco de teste; não use dados que precise preservar.

## Arquitetura do back-end

```text
Front-end ──HTTP──> API NestJS ──Prisma──> PostgreSQL
                       │                      ▲
                       ├── PaymentGateway ──> gateway (mock)
                       └── job em segundo plano ┘
Gateway ──webhook assinado──> API ──> eventos persistidos
```

O Nest usa um único `AppModule`, com responsabilidades agrupadas em `health`, `products`, `orders` e `payments`: saúde verifica o banco; produtos consultam o catálogo; pedidos validam entrada, preservam o valor e controlam estados; pagamentos criam tentativas, recebem eventos e executam a reconciliação. Controllers delegam a serviços; o acesso ao PostgreSQL passa pelo `PrismaService`. DTOs e `ValidationPipe` validam pedidos e rejeitam campos inesperados. Erros HTTP usam o formato padrão do Nest; a saúde do banco usa sua resposta específica de status.

`PaymentGateway` é a interface injetada nos serviços e na entrada de webhooks. O único adapter implementado é o **mock**, selecionado por `PAYMENT_GATEWAY=mock`; o adapter real está previsto para a SPEC 08 e ainda não pode ser selecionado. O mock autentica assinaturas sobre os bytes originais antes do parse JSON. Para staging real, o adapter e a autenticação devem seguir a documentação efetiva do provedor.

### Estados e idempotência

- **Pedido:** `pending → paid | failed | cancelled | expired`; estados finais não voltam. A regra de transição está centralizada em `orders/order-state.ts`. O prazo é duas horas; cinco recusas confirmadas levam a `failed`. Após recusa ou expiração de uma tentativa, o pedido continua pendente se ainda estiver no prazo e abaixo do limite.
- **Tentativa:** `pending → approved | declined | expired | cancelled`. Aprovação libera um código de acesso; cancelamento local ou expiração do pedido encerra sua tentativa pendente na mesma transação.
- **Criação de tentativa:** chave persistida e índice parcial único para uma tentativa pendente por pedido. Reenvio recuperável reutiliza a chave; o mock usa identificação determinística.
- **Webhook:** eventos autenticados são persistidos com unicidade por gateway e event ID. Um evento duplicado não aplica novamente os efeitos; resultados desconhecidos ou conflitantes vão para análise.
- **Polling:** `GET /api/v1/orders/:id` apenas lê o banco e não consulta o gateway nem altera estados. Um job periódico separado reconcilia tentativas, reprocessa webhooks falhados e expira pedidos. A execução não se sobrepõe na mesma instância; locks e transações no banco protegem operações concorrentes.

### Segurança e limitações atuais

- O valor do pedido vem do banco, em centavos; dados de entrada são validados e segredos permanecem no ambiente do back-end.
- A assinatura do webhook mock é validada sobre o corpo bruto antes da interpretação do JSON. O formato real do gateway ainda depende da documentação e da integração de staging.
- **CORS restrito, rate limit e Helmet ainda não estão implementados**; são previstos na SPEC 07. Não considerar essas proteções ativas nesta etapa.
- Não há autenticação: quem tiver a URL ou o ID do pedido pode consultar os dados expostos. Cancelamento local não cancela a cobrança no gateway; aprovação posterior precisa de tratamento operacional.
- Em 29/12/2026, `npm audit --omit=dev` na API apontou **12 alertas** (8 altos e 4 moderados), incluindo dependências transitivas. A revisão de correções compatíveis está prevista na SPEC 07; não foi aplicada atualização forçada.

Para parar o banco, execute `docker compose stop`. Para reiniciá-lo, `docker compose up -d`. Não use `docker compose down -v` se quiser preservar os dados.

Nesta etapa, o Compose inicia somente o banco; a API e o front-end são iniciados separadamente em desenvolvimento.
