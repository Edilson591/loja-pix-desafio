# SPEC 06 — Interface da loja

## Objetivo e dependências
Construir o fluxo responsivo de compra usando a API das SPECs 02 a 05, sem expor credenciais do gateway no navegador.

## Referência visual

- As imagens exportadas do desenho em `design/` são a referência visual oficial da implementação.
- Seguir o desenho em layout, cores, espaçamentos, componentes e estados, usando CSS próprio e sem framework de interface pesado.
- Em caso de divergência entre desenho e comportamento descrito nesta SPEC, o comportamento da SPEC prevalece; registrar a divergência para revisão de Edilson, sem resolvê-la por conta própria.
- Estados não desenhados devem seguir o padrão visual dos componentes existentes, sem criar outra identidade visual.
- A acessibilidade continua obrigatória mesmo quando não estiver detalhada no desenho: labels, foco visível, contraste e mensagens acessíveis.

## Telas e comportamento
1. **Vitrine:** listar produtos ativos com descrição, preço formatado em reais e ação de compra; apresentar carregamento, erro e lista vazia.
2. **Checkout:** mostrar produto e preço; validar nome e e-mail com mensagens associadas aos campos. Criar pedido e tentativa; mostrar carregamento e bloquear clique duplo. Assim que a criação do pedido responder com sucesso, guardar seu `order_id` na URL `/pedidos/:id` antes de solicitar a tentativa. Se a chamada de criação da tentativa falhar, o botão de tentar novamente deve chamar apenas a criação de tentativa para esse mesmo pedido, sem criar outro pedido.
3. **Pix:** exibir QR Code e código copia-e-cola quando disponíveis, botão de copiar, expiração quando informada e opção de cancelamento. Não inventar QR Code ou validade quando ausentes.
4. **Resultado:** exibir aprovação e código de acesso; para tentativa recusada ou expirada, oferecer nova tentativa enquanto o pedido estiver pendente e dentro do prazo; para pedido cancelado, expirado ou encerrado após cinco recusas, mostrar o estado final.

O acompanhamento deve usar `/pedidos/:id` como fonte do identificador: ao abrir ou atualizar a página, recuperar pedido e tentativa atual por `GET /api/v1/orders/:id`. Voltar pelo navegador ou abrir o link diretamente deve restaurar o acompanhamento; mostrar mensagem clara se o pedido não existir ou não puder ser carregado. Considerar que qualquer pessoa com o link poderá consultar as informações expostas por esse endpoint; não apresentar o compartilhamento como acesso privado.

Consultar o pedido a cada **3 segundos por até 2 minutos**. Ao atingir o limite, parar e mostrar o botão **“Verificar novamente”**, que inicia um novo período de polling. Falhas de rede durante o polling devem ser informadas e receber nova tentativa no ciclo seguinte, sem encerrar o acompanhamento antes do limite. Interromper polling ao sair da tela ou ao atingir um resultado que exija ação do usuário.

## Acessibilidade e responsividade
- Layout adaptado a celular e desktop; verificar em largura de celular.
- Campos com labels e mensagens acessíveis, foco visível, contraste adequado e estados de carregamento e erro comunicados ao usuário.
- Usar CSS próprio, sem framework de interface pesado.

## Critérios de aceite
- [ ] Fluxos de aprovação, recusa, expiração, nova tentativa e cancelamento funcionam com mock.
- [ ] Duplo clique não gera pedidos ou tentativas duplicados; polling para corretamente.
- [ ] Atualizar, abrir diretamente ou voltar para `/pedidos/:id` recupera o acompanhamento pelo GET.
- [ ] Se a criação da tentativa falhar depois da criação do pedido, tentar novamente usa o mesmo `order_id`, sem novo POST de pedido.
- [ ] Polling executa a cada três segundos por até dois minutos, continua após falhas de rede e pode ser retomado pelo botão após o limite.
- [ ] Estados de carregamento, erro e vazio são visíveis; copiar funciona quando há código.
- [ ] Layout e navegação por teclado são verificados; lint e build passam.
