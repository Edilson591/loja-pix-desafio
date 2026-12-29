# SPEC 09 — Documentação e entrega

## Objetivo
Preparar uma entrega executável, verificável e honesta sobre o que foi implementado e testado.

## Execução
- Priorizar que `docker compose up` inicie PostgreSQL e API e aplique migrations e seed automaticamente na subida da API, após o banco ficar disponível, sem passos manuais escondidos. O seed deve permanecer repetível conforme a SPEC 02. O front-end deve estar acessível por build estático servido pela API ou por preview documentado.
- Se não houver tempo para automatizar migrations e seed, destacar logo no início do README os comandos manuais exatos e a ordem de execução, sem apresentar o processo como execução completa em um único comando. Não versionar segredos reais.
- Manter também instruções de desenvolvimento com npm separado em `apps/api` e `apps/web`, sem workspaces; informar Node 20+ e portas 3000, 5173 e 5432.
- Testar instruções em clone limpo e registrar requisitos e limitações reais.

## API e README
- Disponibilizar Swagger UI em `/api/v1/docs` e exportar OpenAPI JSON.
- Organizar README: descrição e screenshot ou GIF; execução via Compose e desenvolvimento; tabela de variáveis; diagrama textual da arquitetura; endpoints e Swagger; pagamento e estados; teste manual de aprovação e recusa; testes automatizados; uso de IA e revisão; limitações e próximos passos.
- Mencionar no README o arquivo `.pen` como parte do processo de design. Se houver imagem exportada das telas, usá-la como screenshot inicial.
- Explicar o limite de cinco recusas, o prazo de duas horas do pedido, os estados finais e o cancelamento local da tentativa sem cancelamento no gateway. Documentar também que o GET é leitura pura e que a reconciliação ocorre em segundo plano.
- Documentar credenciais de teste apenas quando forem próprias de desenvolvimento e não forem segredos.
- Se staging tiver sido testado, registrar se a atualização ocorreu por webhook via URL pública, por reconciliação ou por ambos, com instruções para reproduzir o caminho efetivamente verificado.

## Entrega
- Verificar CI, testes, lint, build e fluxo principal em tela de celular.
- Antes de enviar o e-mail, abrir o link do repositório GitHub em janela anônima ou sessão sem login e confirmar que está público e acessível.
- Verificar o histórico Git inteiro em busca de segredos commitados acidentalmente, não apenas o estado atual dos arquivos. Se algum segredo real for encontrado, revogá-lo ou rotacioná-lo e tratar a exposição antes da entrega.
- Manter histórico de commits pequenos e descritivos, sem inventar histórico nem criar commits vazios.
- Disponibilizar repositório GitHub acessível e responder ao e-mail recebido com nome completo, link, tecnologias, gateway escolhido e documentação da API.
- Planejar conclusão em 30/12/2026; prazo oficial informado: 31/12/2026 às 23h59, horário de Brasília.

## Critérios de aceite
- [ ] Clone limpo executa conforme README; migrations e seed funcionam automaticamente na subida ou seus comandos manuais estão destacados no início da documentação.
- [ ] Swagger e OpenAPI estão acessíveis e correspondem à API.
- [ ] CI passa e limitações são declaradas com precisão.
- [ ] Repositório confirmado acessível sem login, histórico inteiro verificado quanto a segredos e informações necessárias preparadas para o e-mail de entrega.
