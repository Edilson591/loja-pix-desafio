# SPEC 02 — Catálogo de produtos

## Objetivo
Persistir e disponibilizar os produtos ativos da loja para consulta pela API.

## Dependência
SPEC 01 concluída.

## Dados
- Modelo `products`: `id`, `slug` único, `name`, `description`, `price_cents`, `active`, `created_at` e `updated_at`.
- Preço inteiro em centavos e maior que zero. A migration deve criar uma check constraint no banco para garantir `price_cents > 0`; produtos com preço inválido não devem ser incluídos no seed.
- Criar migration e seed repetível com três produtos digitais: e-book, curso e planilha premium, identificados respectivamente pelos slugs `ebook`, `curso` e `planilha-premium`. O seed deve fazer upsert por `slug`, sem criar duplicatas ao ser executado novamente.

## API
- `GET /api/v1/products`: lista os produtos ativos, com identificação, nome, descrição e preço em centavos. Retorna lista vazia quando não houver produtos ativos.
- `GET /api/v1/products/:id`: retorna um produto ativo; identificador inexistente ou produto inativo retorna 404.
- Os endpoints não aceitam preço enviado pelo cliente e não expõem detalhes internos do banco em erros.

## Critérios de aceite
- [ ] Migration aplicável a um banco novo e seed documentado.
- [ ] Três produtos ativos aparecem na listagem; executar o seed novamente não cria duplicatas.
- [ ] A consulta individual encontra produto ativo e responde 404 para produto inativo ou inexistente.
- [ ] Preços são retornados como inteiros em centavos.
- [ ] O banco rejeita preços zero ou negativos pela check constraint, inclusive em operações diretas no banco.
- [ ] Lint, build e verificações pertinentes passam; README explica migration e seed.
