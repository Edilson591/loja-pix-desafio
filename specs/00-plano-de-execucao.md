# Plano de execução — SPECs 01 a 09

## Prazo e forma de trabalho

- Desenvolvimento assistido por IA, **uma SPEC por vez**, com revisão de Edilson ao final de cada etapa antes de avançar.
- Entrega planejada para **30/12/2026**, com e-mail enviado nesse dia. Não há tempo disponível no dia 31.
- Prazo oficial: **31/12/2026 às 23h59, horário de Brasília**.
- As estimativas abaixo incluem implementação assistida e revisão de Edilson. São planejamento, não garantia; bloqueios e tempos reais devem ser registrados durante a execução.

## Organização do back-end

O back-end usa um único `AppModule` e organiza responsabilidades em `health`, `products`, `orders` e `payments`. Controllers delegam aos serviços; o acesso ao banco passa pelo Prisma. O domínio mantém a máquina de estados do pedido em `orders/order-state.ts`, e o contrato `PaymentGateway` isola operações e verificação de assinatura do adapter. O mock é o padrão; a SPEC 08 registra o adapter parcial do staging e suas limitações.

O processamento de eventos, reconciliação e expiração ocorre em segundo plano com persistência, transações e controle de concorrência. O GET de pedido é leitura pura. Foram extraídos serviços para saúde e produtos porque seus controllers acessavam diretamente o Prisma; a dependência concreta do mock no serviço e no bootstrap foi substituída pela interface injetada. Essas alterações preservam endpoints e regras existentes. A SPEC 07 adiciona Helmet, CORS restrito à origem configurada e rate limit aos POSTs do cliente.

O prazo de duas horas é definido em `orders/orders.service.ts`; o limite de cinco recusas, a idempotência de tentativa, o processamento de eventos e o job de reconciliação e expiração ficam em `payments/payments.service.ts`, apoiados por constraints e transações no PostgreSQL. A revisão posterior à SPEC 07 confirmou controllers delegando aos serviços, regras de transição centralizadas e gateway injetado pela interface; não foi necessária nova refatoração. O filtro HTTP padroniza erros, e os detalhes e limitações de segurança estão registrados no README.

## Antes da SPEC 01 — ação fora do código (29/12)

Consultar a documentação oficial do gateway Juntos Se Faz e solicitar credenciais de staging pelo canal indicado. Não esperar a SPEC 08: o acesso ao gateway depende de terceiros.

| Registro | Situação |
|---|---|
| Data da consulta | 29/12/2026 |
| Canal oficial | Cadastro na plataforma do gateway: https://www.juntosefaz.com.br/gateway, linkada pela página do desafio |
| Responsável pelo cadastro | Edilson, diretamente no site |
| Estado do pedido de credenciais | Conta criada e ativação paga por Edilson em 29/12/2026; token obtido |
| Resposta ou bloqueio | Acesso ativado; manter o comprovante de pagamento para eventual pedido de reembolso |

Não registrar tokens, senhas ou quaisquer credenciais no repositório.

Repositório GitHub `loja-pix-desafio`: **já criado e público**, com primeiro push das especificações: [github.com/Edilson591/loja-pix-desafio](https://github.com/Edilson591/loja-pix-desafio). Na SPEC 01, fazer o push da estrutura e do workflow reais e validar a CI no GitHub desde o início; o primeiro push das aplicações e da CI ainda não foi feito.

## Cronograma — 29/12/2026

Meta do dia: SPECs 01 a 04 concluídas, fluxo Pix simulado funcionando, commits feitos e CI verde.

Em paralelo às SPECs 02 a 04, Edilson desenha o arquivo `.pen` hoje, com foco em celular e timebox de 30 a 45 minutos. O desenho não bloqueia o desenvolvimento do back-end.

| SPEC | Implementação assistida + revisão | Conclusão objetiva |
|---|---:|---|
| [01 — Fundação](01-fundacao-do-projeto.md) | 1h30 | Todos os critérios de aceite da SPEC 01 cumpridos, incluindo banco e API acessíveis, lint e build passando e workflow real verde no GitHub. |
| [02 — Catálogo](02-catalogo-de-produtos.md) | 45 min | Todos os critérios da SPEC 02 cumpridos, incluindo migration, seed repetível por slug, constraint de preço e consultas. |
| [03 — Pedidos](03-pedidos.md) | 1h15 | Todos os critérios da SPEC 03 cumpridos, incluindo valor do banco, estados, prazo, cancelamento e testes pertinentes. |
| [04 — Pix com mock](04-pagamento-pix-mock.md) | 2h | Todos os critérios da SPEC 04 cumpridos, incluindo simulação observável, recuperação e idempotência de tentativas. |

**Total estimado: 5h30**, além da consulta ao gateway e de eventuais bloqueios. Fazer commits ao concluir partes funcionais e verificar CI após os pushes; não fabricar commits apenas para atingir uma quantidade.

### Dependência entre SPECs 04 e 05

A SPEC 04 exige que o mock seja resolvido pelo job de reconciliação, definido na SPEC 05, sem temporizador em memória. Para concluir a SPEC 04 no dia 29, implementar nessa etapa **somente a parte mínima do job e do processamento necessária para consultar e aplicar o resultado do mock**, respeitando as regras da SPEC 05. A revisão completa da SPEC 05 no dia 30 cobre webhook, persistência e reprocessamento de eventos e os demais critérios dessa SPEC. Não marcar a SPEC 04 como concluída se o fluxo simulado ainda não funcionar.

## Cronograma — 30/12/2026

Meta do dia: SPECs 05 a 09 concluídas, respeitando os cortes, e e-mail de entrega enviado.

A SPEC 06 será implementada a partir do desenho aprovado por Edilson. Se o desenho não ficar pronto em 29/12, a SPEC 06 seguirá pela descrição textual, sem atrasar a entrega.

| SPEC | Implementação assistida + revisão | Conclusão objetiva |
|---|---:|---|
| [05 — Webhook e reconciliação](05-webhook-e-reconciliacao.md) | 1h30 | Todos os critérios da SPEC 05 cumpridos, incluindo idempotência, eventos desconhecidos, recuperação de falhas e reconciliação. |
| [06 — Interface](06-interface-da-loja.md) | 2h | Todos os critérios da SPEC 06 cumpridos, incluindo fluxo responsivo, recuperação por URL e polling. |
| [07 — Qualidade, segurança e CI](07-qualidade-seguranca-e-ci.md) | 1h30 | Todos os critérios da SPEC 07 cumpridos, com testes do fluxo principal e CI completa verde. |
| [08 — Gateway real](08-gateway-real.md) | Até 1h30 | Critérios da SPEC 08 cumpridos com staging testado ou, se houver corte, bloqueio ou esgotamento do teto, mock funcional e limitação documentada sem alegar validação real. |
| [09 — Documentação e entrega](09-documentacao-e-entrega.md) | 1h30 | Critérios da SPEC 09 cumpridos e e-mail de resposta enviado ao recrutador. |

**Total estimado: até 8h**, incluindo o teto do gateway, sem contar bloqueios adicionais. Começar cedo e preservar tempo para testes, README e envio; se o tempo não comportar o plano, aplicar os cortes abaixo. A meta do meio-dia é um ponto de decisão, não uma garantia de que o tempo estimado para as SPECs 05 e 06 caberá na manhã disponível.

## Pontos de corte

1. **Noite de 29/12:** se a SPEC 04 não estiver concluída, cortar automaticamente o gateway real da SPEC 08 no dia 30. Finalizar o mock e documentá-lo como gateway da entrega.
2. **Meio-dia de 30/12:** se a SPEC 06 não estiver concluída, cortar nesta ordem: gateway real; screenshot/GIF elaborado (usar screenshot simples); refinamentos visuais fora dos critérios de aceite.
3. **SPEC 08:** mesmo sem os cortes acima, limitar a tentativa de integração real a **1h30**. Ao esgotar o teto, seguir com mock documentado e concluir a entrega.

**Nunca cortar:** README executável, testes do fluxo principal, CI verde, verificação do repositório público e envio do e-mail em 30/12. Preservar os critérios de aceite obrigatórios das etapas mantidas; registrar qualquer limitação real.

## Rascunho do e-mail de entrega

Responder à mensagem original do recrutador. Antes de enviar, preencher o link e confirmar o gateway e a frase de testes de acordo com o que efetivamente aconteceu; não declarar testes ou integração real não realizados.

**Assunto:** Re: Desafio técnico — Edilson Luciano dos Santos

> Olá, tudo bem?
>
> Segue minha entrega do desafio técnico.
>
> **Nome:** Edilson Luciano dos Santos  
> **Repositório:** [PREENCHER LINK DO REPOSITÓRIO]  
> **Tecnologias:** React, Vite e TypeScript no front-end; NestJS, TypeScript, Prisma e PostgreSQL no back-end; Docker Compose; Vitest e Supertest para testes.  
> **Gateway utilizado:** [CONFIRMAR: mock documentado ou gateway real em staging].  
> **Documentação da API:** Swagger em `/api/v1/docs`, disponível ao executar a aplicação conforme o README do repositório.
>
> Testei o fluxo principal e os testes automatizados conforme descrito no README; a integração real em staging somente foi validada se estiver explicitamente documentada no repositório.
>
> Obrigado pela oportunidade. Fico à disposição para esclarecer dúvidas.
>
> Edilson Luciano dos Santos

Se o fluxo principal ou os testes automatizados não tiverem sido verificados, ajustar a frase antes do envio para relatar somente o que foi de fato testado e registrar a limitação.

## Checklist final — 30/12

- [ ] CI, testes, lint e build verdes.
- [ ] Clone limpo executado conforme o README, incluindo migrations e seed.
- [ ] Repositório aberto em janela anônima e confirmado público, sem login.
- [ ] Histórico Git inteiro verificado quanto a segredos; qualquer segredo encontrado foi tratado.
- [ ] Fluxo principal testado em largura de celular.
- [ ] Gateway efetivamente usado e testes realmente realizados conferidos no README e no e-mail.
- [ ] E-mail enviado em 30/12, respondendo à mensagem original do recrutador.
