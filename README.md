# Loja Pix

Loja de produtos digitais com vitrine, checkout e acompanhamento de Pix simulado. O mock é o padrão para testar aprovação, recusa, expiração e cancelamento.

![Referência visual das telas da loja](design/page.png)

O arquivo editável do desenho foi removido por precaução após um alerta na varredura de segredos; a imagem acima e as demais imagens exportadas em `design/` permanecem como referência visual.

## Execução rápida — Docker Compose

Com Docker Desktop e Node.js 20+ instalados, copie `.env.example` para `.env`, `apps/api/.env.example` para `apps/api/.env` e `apps/web/.env.example` para `apps/web/.env`. Em seguida, na raiz:

```sh
docker compose up --build
```

O Compose inicia PostgreSQL e API; **migrations e seed são aplicados automaticamente** quando o banco fica disponível. A API fica em `http://localhost:3000/api/v1` e o Swagger em `http://localhost:3000/api/v1/docs`.

Em outro terminal, instale e inicie o front-end em desenvolvimento:

```sh
npm --prefix apps/web ci
npm run dev:web
```

Abra `http://localhost:5173`. Para servir o build estático em vez do servidor de desenvolvimento:

```sh
npm --prefix apps/web run build
npm --prefix apps/web exec -- vite preview apps/web --host 127.0.0.1 --port 5173 --strictPort
```

Esses comandos do front-end são separados: `docker compose up` inicia apenas banco e API.

## Pré-requisitos

- Node.js 20 ou superior e npm.
- Docker Desktop com Docker Compose.
- Portas 3000 (API), 5173 (web) e 5432 (PostgreSQL) disponíveis.

## Desenvolvimento local

Copie `.env.example` da raiz para `.env`, `apps/api/.env.example` para `apps/api/.env` e `apps/web/.env.example` para `apps/web/.env`. Os valores são exemplos para desenvolvimento local. Ajuste a URL da API caso altere as credenciais do PostgreSQL. Nunca versione arquivos `.env` reais.

Instale as dependências separadamente, a partir da raiz:

```sh
npm --prefix apps/api ci
npm --prefix apps/web ci
docker compose up -d db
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

Os produtos ativos estão disponíveis em `GET http://localhost:3000/api/v1/products` e `GET http://localhost:3000/api/v1/products/:id`. Os preços são inteiros em centavos. A migration cria a tabela e a constraint de preço; o seed cria ou atualiza os três produtos pelo slug e pode ser executado novamente sem duplicá-los.

### Variáveis de ambiente

| Variável | Onde | Uso |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env` na raiz | Banco local do Compose; os exemplos são apenas para desenvolvimento. |
| `POSTGRES_PORT`, `API_PORT` | Ambiente do Compose, opcionais | Portas publicadas; padrão 5432 e 3000. |
| `DATABASE_URL` | `apps/api/.env` | Conexão da API local; no Compose é substituída pela conexão interna com `db`. |
| `FRONTEND_ORIGIN` | `apps/api/.env` | Origem permitida pelo CORS; padrão `http://localhost:5173`. |
| `PAYMENT_GATEWAY` | `apps/api/.env` | `mock` por padrão ou `juntosefaz` para staging parcial. |
| `JUNTOSEFAZ_TOKEN`, `JUNTOSEFAZ_BASE_URL` | `apps/api/.env` | Credencial privada e URL do staging, usadas apenas pelo back-end. |
| `MOCK_WEBHOOK_SECRET` | `apps/api/.env` | Segredo para autenticar o webhook mock; não necessário para reconciliação do mock. |
| `RECONCILIATION_INTERVAL_MS` | `apps/api/.env` | Intervalo do job; padrão 3000 ms e mínimo 1000 ms. |
| `VITE_API_URL` | `apps/web/.env` | URL pública da API; exemplo `http://localhost:3000/api/v1`. Não coloque segredos em variáveis `VITE_`. |

### Documentação e endpoints

O [Swagger UI](http://localhost:3000/api/v1/docs) e o [OpenAPI JSON](http://localhost:3000/api/v1/docs-json) ficam disponíveis com a API em execução. O JSON pode ser salvo pelo navegador ou por `curl http://localhost:3000/api/v1/docs-json -o openapi.json`.

| Método | Caminho | Finalidade |
|---|---|---|
| GET | `/api/v1/health` | Saúde da API e do banco. |
| GET | `/api/v1/products`, `/api/v1/products/:id` | Catálogo ativo. |
| POST | `/api/v1/orders` | Criar pedido com valor do banco. |
| GET | `/api/v1/orders/:id` | Consultar pedido e tentativa atual, sem alterar estado. |
| POST | `/api/v1/orders/:id/payment-attempts` | Criar ou recuperar tentativa Pix pendente. |
| POST | `/api/v1/orders/:id/cancel` | Cancelar pedido pendente e tentativa local. |
| POST | `/api/v1/webhooks/payment` | Receber evento mock autenticado. |

Para criar um pedido, envie `POST /api/v1/orders` com JSON contendo apenas `product_id`, `customer_name` e `customer_email`. Consulte com `GET /api/v1/orders/:id` e cancele um pedido pendente dentro do prazo com `POST /api/v1/orders/:id/cancel`. O preço é copiado do produto no servidor e o prazo é de duas horas.

Com `PAYMENT_GATEWAY=mock`, `POST /api/v1/orders/:id/payment-attempts` cria uma tentativa Pix simulada. O código retornado é fictício, não é um Pix válido e não movimenta dinheiro. O processo em segundo plano consulta a tentativa depois de aproximadamente cinco segundos: e-mails contendo `recusa@` resultam em recusa, `expira@` em expiração e os demais em aprovação. Repetir a criação retorna a tentativa pendente; após falha de criação, a mesma chave é reutilizada na recuperação. O mock é determinístico e não depende de temporizador em memória. O cancelamento é local e não cancela cobranças de um gateway externo.

### Staging Juntos Se Faz — integração parcial

Para exercitar o staging, configure no ambiente **somente do back-end** `PAYMENT_GATEWAY=juntosefaz`, `JUNTOSEFAZ_TOKEN` e, se necessário, `JUNTOSEFAZ_BASE_URL=https://www.juntosefaz.com.br/gateway/api/v1`; reinicie a API. Não versione nem compartilhe o token. Use dados fictícios. Volte para `PAYMENT_GATEWAY=mock` para testar o fluxo completo de aprovação e recusa.

Em 29/12/2026, foi verificada uma criação autenticada via `POST /payments` no staging (HTTP 201, identificador e código Pix **simulado e não pagável**) e uma consulta `GET /payments/:id` pelo adapter. **A documentação oficial informa que o staging não persiste recursos e que o GET não consulta o estado criado.** Por isso, o adapter trata a consulta apenas como demonstrativa e não a usa para aprovar, recusar ou expirar uma tentativa. Não foi validada reconciliação confiável nem recebimento de webhook real: a documentação consultada não especifica um mecanismo para autenticar notificações; o endpoint recusa webhooks nesse modo. Nenhum túnel foi usado no teste.

O provedor não documenta garantia de idempotência de criação nesse ambiente. Antes de enviar, registramos a tentativa e que o envio foi iniciado. Em caso de timeout, falha ou reinício com resultado desconhecido, a tentativa continua pendente para análise e **não é reenviada automaticamente**; uma requisição repetida retorna a mesma tentativa em processamento. O mock, por sua vez, continua recuperando criações com a mesma chave. O staging parcial não substitui o fluxo ponta a ponta do mock.

O webhook de desenvolvimento `POST /api/v1/webhooks/payment` aceita eventos mock JSON com `event_id`, `gateway_payment_id` e `status` (`approved`, `declined` ou `expired`). Configure `MOCK_WEBHOOK_SECRET` apenas no ambiente da API e envie no cabeçalho `x-mock-signature` o HMAC-SHA256 hexadecimal dos bytes exatos do corpo, usando esse segredo. A assinatura é validada antes de interpretar o JSON; sem segredo configurado, o webhook rejeita requisições. Esse contrato é somente do mock, não uma afirmação sobre a assinatura do gateway real.

Eventos autenticados são persistidos antes da resposta HTTP 200 e processados em segundo plano. O job executa a cada três segundos por padrão, ajustáveis via `RECONCILIATION_INTERVAL_MS` (mínimo 1000 ms); falhas são retomadas após pelo menos esse intervalo, até cinco tentativas, quando passam para análise manual (`needs_review`). Pagamentos desconhecidos, ambíguos ou resultados conflitantes/tardios também são encaminhados para análise. O job expira pedidos fora do prazo e suas tentativas pendentes; o GET de acompanhamento continua somente de leitura. O cancelamento local não impede pagamento no gateway: cobranças aprovadas tardiamente exigem tratamento operacional e não liberam acesso automaticamente.

### Teste manual do mock

1. Com o gateway `mock`, abra a vitrine, escolha um produto e preencha nome e e-mail.
2. Para aprovação, use um e-mail fictício como `teste@example.com`. Após alguns segundos, a tela deve mostrar o código de acesso.
3. Para recusa, use `recusa@example.com`; para expiração da tentativa, `expira@example.com`. A tela oferece outra tentativa enquanto o pedido permanecer válido.
4. O código Pix mostrado é apenas uma simulação e não pode ser pago. Ao chegar a cinco recusas, o pedido termina como `failed`.

No PowerShell, se a política local bloquear `npm.ps1`, use `npm.cmd` no lugar de `npm`.

## Verificações

Na raiz, execute `npm run lint` e `npm run build`. Para formatar uma aplicação, use `npm --prefix apps/api run format` ou `npm --prefix apps/web run format`.

Depois do build, execute os testes unitários da API com `npm --prefix apps/api test` (Vitest e testes Node). A CI também executa o teste de interface no navegador com dados simulados.

Para os testes de integração, crie um banco PostgreSQL **dedicado** cujo nome termine em `_test`. A suíte rejeita outro nome antes de executar migrations ou limpar dados; ela **apaga eventos, tentativas e pedidos desse banco de teste**. Após o build, passe `DATABASE_URL` explicitamente no ambiente e execute `npm --prefix apps/api run test:integration`. O comando aplica migrations e seed, inicia uma API isolada na porta 3301 e executa testes de integração com Supertest e testes de webhook. Não use um banco com dados que precise preservar.

Por exemplo, com o PostgreSQL local já iniciado e um banco `loja_test` criado, no PowerShell:

```powershell
$env:DATABASE_URL = 'postgresql://loja_dev:loja_dev@127.0.0.1:5432/loja_test?schema=public'
npm.cmd --prefix apps/api run test:integration
Remove-Item Env:DATABASE_URL
```

Para configurar uma origem diferente para o front-end, ajuste `FRONTEND_ORIGIN` no ambiente da API; o padrão é `http://localhost:5173`. A origem deve ser a URL exata, sem barra final.

## Arquitetura do back-end

```text
Front-end ──HTTP──> API NestJS ──Prisma──> PostgreSQL
                       │                      ▲
                       ├── PaymentGateway ──> gateway (mock)
                       └── job em segundo plano ┘
Gateway ──webhook assinado──> API ──> eventos persistidos
```

O Nest usa um único `AppModule`, com responsabilidades agrupadas em `health`, `products`, `orders` e `payments`: saúde verifica o banco; produtos consultam o catálogo; pedidos validam entrada, preservam o valor e controlam estados; pagamentos criam tentativas, recebem eventos e executam a reconciliação. São grupos de arquivos e providers, não módulos Nest separados. Controllers delegam a serviços; o acesso ao PostgreSQL passa pelo `PrismaService`. DTOs e `ValidationPipe` validam pedidos e rejeitam campos inesperados. O `HttpExceptionFilter` padroniza erros HTTP com `statusCode`, `error` e `message`, sem stack trace na resposta; a saúde indisponível também informa o estado do banco.

`PaymentGateway` é a interface injetada nos serviços e na entrada de webhooks. O adapter **mock** é o padrão; o adapter `juntosefaz` usa o staging demonstrativo com as limitações descritas acima. O mock autentica assinaturas sobre os bytes originais antes do parse JSON. O staging recusa webhooks até haver um método de autenticação documentado.

O prazo de duas horas é definido em `orders/orders.service.ts`. Em `payments/payments.service.ts` ficam o limite de cinco recusas, a criação idempotente de tentativas, o processamento dos eventos e o job de reconciliação e expiração. O job evita sobreposição na mesma instância e aguarda a execução em andamento ao encerrar; os locks e as transações tratam concorrência no banco. A migration de tentativas contém o índice parcial único, e a de eventos garante unicidade por gateway e ID do evento.

### Estados e idempotência

- **Pedido:** `pending → paid | failed | cancelled | expired`; estados finais não voltam. A regra de transição está centralizada em `orders/order-state.ts`. O prazo é duas horas; cinco recusas confirmadas levam a `failed`. Após recusa ou expiração de uma tentativa, o pedido continua pendente se ainda estiver no prazo e abaixo do limite.
- **Tentativa:** `pending → approved | declined | expired | cancelled`. Aprovação libera um código de acesso; cancelamento local ou expiração do pedido encerra sua tentativa pendente na mesma transação.
- **Criação de tentativa:** chave persistida e índice parcial único para uma tentativa pendente por pedido. Reenvio recuperável reutiliza a chave; o mock usa identificação determinística.
- **Webhook:** eventos autenticados são persistidos com unicidade por gateway e event ID. Um evento duplicado não aplica novamente os efeitos; resultados desconhecidos ou conflitantes vão para análise.
- **Polling:** `GET /api/v1/orders/:id` apenas lê o banco e não consulta o gateway nem altera estados. Um job periódico separado reconcilia tentativas, reprocessa webhooks falhados e expira pedidos. A execução não se sobrepõe na mesma instância; locks e transações no banco protegem operações concorrentes.

### Segurança e limitações atuais

- O valor do pedido vem do banco, em centavos; dados de entrada são validados e segredos permanecem no ambiente do back-end.
- A assinatura do webhook mock é validada sobre o corpo bruto antes da interpretação do JSON. O formato real do gateway ainda depende da documentação e da integração de staging.
- Helmet e CORS estão ativos, este último limitado a `FRONTEND_ORIGIN`. Os POSTs de pedido, tentativa e cancelamento compartilham limite de 30 requisições por minuto por IP; GET e webhook ficam fora desse limite. O contador fica em memória por instância e não é distribuído entre réplicas.
- Não há autenticação: quem tiver a URL ou o ID do pedido pode consultar os dados expostos. Cancelamento local não cancela a cobrança no gateway; aprovação posterior precisa de tratamento operacional.
- Em 29/12/2026, após adicionar Swagger, o audit da API apontou **30 alertas** no total (2 críticos, 14 altos, 11 moderados e 3 baixos); `npm audit --omit=dev` apontou **14** (10 altos e 4 moderados). Os críticos estão em dependências de desenvolvimento; há também alertas de produção. Foi atualizada uma dependência transitiva compatível (`path-to-regexp`), sem `--force`; os restantes exigem revisão ou atualizações potencialmente incompatíveis.

### Uso de IA

O projeto foi desenvolvido com assistência de IA via OpenCode para estruturar especificações, implementar e revisar partes do código, documentar e executar verificações. Edilson revisou as etapas e aprovou a continuidade; os comandos de testes e a CI permitem reproduzir as verificações. A integração de staging e suas limitações estão descritas separadamente acima.

Para parar o banco, execute `docker compose stop`. Para reiniciá-lo, `docker compose up -d`. Não use `docker compose down -v` se quiser preservar os dados.

O Compose inicia banco e API; o front-end é iniciado separadamente conforme as instruções no início deste README.
