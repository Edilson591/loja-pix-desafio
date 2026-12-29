# SPEC 01 — Fundação do projeto

## 1. Objetivo

Preparar a estrutura inicial da loja para que o desenvolvimento das próximas etapas aconteça sobre uma base organizada, executável e fácil de verificar.

Ao final desta etapa, o front-end, a API e o banco de dados devem iniciar em ambiente de desenvolvimento, e a API deve conseguir verificar a conexão com o PostgreSQL.

## Preparação do repositório e CI

Criar o repositório público `loja-pix-desafio` no GitHub antes de iniciar o desenvolvimento. Fazer o commit e o primeiro push da estrutura inicial assim que estiverem disponíveis e validar o workflow no GitHub logo no início. O workflow deve executar lint e build reais das duas aplicações quando essas estruturas e scripts existirem; não usar verificações fictícias para apresentar a CI como concluída.

## 2. Tecnologias

| Componente | Tecnologia |
|---|---|
| Organização | Um repositório, com API e front-end em pastas separadas |
| Front-end | React, Vite e TypeScript |
| API | NestJS e TypeScript |
| Banco de dados | PostgreSQL |
| Acesso ao banco | Prisma |
| Ambiente local | Docker Compose |
| Padronização | ESLint e Prettier |

O repositório terá duas aplicações, cada uma com seu próprio `package.json`: `apps/api` e `apps/web`. Usar **npm nos dois lados, sem workspaces e sem ferramentas de monorepo**. O `package.json` da raiz terá somente scripts de conveniência, conforme descrito abaixo.

Usar **Node.js 20 ou superior**, declarado em `engines` nos arquivos `package.json` e documentado no README. Fixar as portas de desenvolvimento: API **3000**, front-end **5173** e PostgreSQL **5432**.

## 3. Estrutura inicial

```text
loja-pix-desafio/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── health/
│   │   │   └── main.ts
│   │   ├── .env.example
│   │   └── package.json
│   └── web/
│       ├── src/
│       ├── .env.example
│       └── package.json
├── .gitignore
├── .github/
│   └── workflows/
│       └── ci.yml
├── docker-compose.yml
├── package.json
└── README.md
```

A estrutura pode receber outros arquivos de configuração necessários, mantendo a divisão entre API e front-end.

O `package.json` da raiz existe apenas para oferecer os scripts de conveniência `dev:api`, `dev:web`, `lint` e `build`, que chamam os comandos das respectivas pastas. Os scripts `lint` e `build` devem executar as verificações das duas aplicações. As dependências de cada aplicação permanecem no seu próprio `package.json`.

## 4. Requisitos funcionais

### RF01 — Inicialização do banco

O PostgreSQL deve iniciar por meio do Docker Compose, com volume persistente para os dados.

As credenciais e demais configurações locais devem ser fornecidas por variáveis de ambiente. Os valores de exemplo devem ser apropriados apenas para desenvolvimento.

### RF02 — Inicialização da API

A API deve:

- Iniciar em modo de desenvolvimento.
- Usar o prefixo `/api/v1`.
- Ler a configuração de conexão com o banco a partir de variável de ambiente.
- Disponibilizar o endpoint de saúde.
- Encerrar a conexão com o banco adequadamente ao parar a aplicação.

### RF03 — Verificação de saúde

**Endpoint:** `GET /api/v1/health`

A resposta deve indicar o estado da aplicação e da conexão com o banco.

Exemplo quando o banco estiver acessível:

```json
{
  "status": "ok",
  "database": "up"
}
```

Quando a API estiver ativa, mas o banco estiver indisponível, o endpoint deve responder com **HTTP 503** e informar que o banco está indisponível, sem expor detalhes internos da conexão.

### RF04 — Inicialização do front-end

O projeto web deve iniciar pelo Vite e exibir uma página inicial simples identificando a loja.

A interface definitiva da vitrine será desenvolvida em uma etapa posterior.

### RF05 — Documentação de execução

O README inicial deve explicar:

1. Pré-requisitos para rodar o projeto.
2. Como preparar os arquivos de ambiente.
3. Como iniciar o banco.
4. Como iniciar a API e o front-end.
5. Como acessar o endpoint de saúde.
6. Como executar as verificações e os builds.

## 5. Configuração e qualidade

- Manter segredos fora do código-fonte e do controle de versão.
- Disponibilizar arquivos `.env.example` com as variáveis necessárias, sem segredos reais.
- Configurar `.gitignore` para dependências, builds, arquivos de ambiente e demais artefatos locais.
- Disponibilizar comandos para desenvolvimento, lint, formatação e build.
- Usar TypeScript no front-end e na API.
- Preparar o Prisma para as próximas etapas. Os modelos de produtos e pedidos serão definidos nas respectivas especificações.
- Criar um workflow mínimo no GitHub Actions que execute, a cada push, lint e build da API e do front-end. Usar uma versão de Node compatível com o requisito de Node 20 ou superior.

## 6. Docker Compose

Nesta primeira etapa, o Compose deve garantir pelo menos a execução do PostgreSQL. A configuração também deve preparar o caminho para a API no Compose, conforme a especificação geral.

**Resultado final esperado do projeto:** `docker compose up` deve permitir executar a aplicação de forma documentada. Nesta etapa, a prioridade é validar o banco e a conexão da API; a experiência completa em um comando será conferida na etapa de entrega.

## 7. Critérios de aceite

A etapa estará concluída quando:

- [ ] O PostgreSQL iniciar pelo Docker Compose e preservar dados no volume.
- [ ] A API iniciar em desenvolvimento e conectar ao banco.
- [ ] `GET /api/v1/health` retornar HTTP 200 quando o banco estiver disponível.
- [ ] O mesmo endpoint retornar HTTP 503 quando o banco estiver indisponível.
- [ ] O front-end iniciar e abrir no navegador.
- [ ] Lint e build passarem para os projetos configurados.
- [ ] O workflow de CI executar lint e build de ambas as aplicações a cada push e passar no GitHub.
- [ ] Node.js 20 ou superior constar no README e em `engines`; as portas 3000, 5173 e 5432 estarem configuradas e documentadas.
- [ ] Os scripts de conveniência da raiz executarem os comandos correspondentes sem workspaces.
- [ ] Os arquivos de exemplo de ambiente estiverem documentados.
- [ ] O README permitir que outra pessoa inicie o ambiente local.

## 8. Verificação manual

1. Preparar as variáveis de ambiente conforme o README.
2. Iniciar o PostgreSQL pelo Docker Compose.
3. Iniciar a API e acessar `/api/v1/health`.
4. Confirmar resposta HTTP 200 com banco disponível.
5. Parar o banco e repetir a chamada, confirmando HTTP 503.
6. Iniciar o front-end e abrir a página no navegador.
7. Executar lint e build pelos scripts da raiz.
8. Após um push, conferir o resultado do workflow no GitHub Actions.

## 9. Fora do escopo

- Cadastro e listagem de produtos.
- Pedidos e pagamentos.
- Integração com gateway.
- Telas finais da loja.
- Testes dos fluxos de compra.
- Ampliação da CI com os testes dos fluxos, que serão implementados nas próximas etapas.

**Próxima especificação:** catálogo de produtos, incluindo modelo no Prisma, migration, seed com três produtos e endpoints de consulta.
