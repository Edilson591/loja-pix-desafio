# Loja Pix

Fundação de uma loja de produtos digitais. O catálogo e o fluxo de pagamento serão implementados nas próximas etapas.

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
```

Em dois terminais, execute:

```sh
npm run dev:api
```

```sh
npm run dev:web
```

Abra `http://localhost:5173`. A saúde da API está em `http://localhost:3000/api/v1/health`: retorna 200 com banco disponível e 503 quando indisponível. O banco mantém dados no volume Docker `postgres_data`.

No PowerShell, se a política local bloquear `npm.ps1`, use `npm.cmd` no lugar de `npm`.

## Verificações

Na raiz, execute `npm run lint` e `npm run build`. Para formatar uma aplicação, use `npm --prefix apps/api run format` ou `npm --prefix apps/web run format`.

Para parar o banco, execute `docker compose stop`. Para reiniciá-lo, `docker compose up -d`. Não use `docker compose down -v` se quiser preservar os dados.

Nesta etapa, o Compose inicia somente o banco; a API e o front-end são iniciados separadamente em desenvolvimento.
