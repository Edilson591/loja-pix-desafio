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

Para criar um pedido, envie `POST /api/v1/orders` com JSON contendo apenas `product_id`, `customer_name` e `customer_email`. Consulte com `GET /api/v1/orders/:id` e cancele um pedido pendente dentro do prazo com `POST /api/v1/orders/:id/cancel`. O preço é copiado do produto no servidor e o prazo é de duas horas. A expiração automática do pedido será implementada na próxima etapa.

Com `PAYMENT_GATEWAY=mock`, `POST /api/v1/orders/:id/payment-attempts` cria uma tentativa Pix simulada. O código retornado é fictício, não é um Pix válido e não movimenta dinheiro. O processo em segundo plano consulta a tentativa depois de aproximadamente cinco segundos: e-mails contendo `recusa@` resultam em recusa, `expira@` em expiração e os demais em aprovação. Repetir a criação retorna a tentativa pendente; após falha de criação, a mesma chave é reutilizada na recuperação. O mock é determinístico e não depende de temporizador em memória. O cancelamento é local e não cancela cobranças de um gateway externo.

No PowerShell, se a política local bloquear `npm.ps1`, use `npm.cmd` no lugar de `npm`.

## Verificações

Na raiz, execute `npm run lint` e `npm run build`. Para formatar uma aplicação, use `npm --prefix apps/api run format` ou `npm --prefix apps/web run format`.

Para executar os testes unitários da máquina de estados, use `npm --prefix apps/api test`.

Para parar o banco, execute `docker compose stop`. Para reiniciá-lo, `docker compose up -d`. Não use `docker compose down -v` se quiser preservar os dados.

Nesta etapa, o Compose inicia somente o banco; a API e o front-end são iniciados separadamente em desenvolvimento.
