# SPEC 08 — Gateway real em staging

## Objetivo
Integrar o gateway Juntos Se Faz em ambiente de staging, caso documentação e credenciais estejam disponíveis, preservando o mock como alternativa documentada.

## Ação antecipada
Consultar a documentação oficial e solicitar credenciais de staging o quanto antes, sem esperar a conclusão das etapas anteriores. Registrar dependências e bloqueios. Não presumir endpoints, formatos ou mecanismos de assinatura.

Reservar **no máximo 1 hora e 30 minutos** para a tentativa de integração real. Ao atingir esse teto sem concluí-la, interromper a tentativa, manter o mock funcional, documentar a limitação e seguir para a documentação e entrega.

## Implementação
- Implementar o adapter real pela interface da SPEC 04, selecionável por `PAYMENT_GATEWAY=juntosefaz`.
- Criar Pix, consultar estado e interpretar notificações conforme documentação oficial; usar a chave de idempotência quando suportada.
- Validar assinatura ou origem conforme o provedor, com segredos exclusivamente no back-end. Se houver assinatura do payload, usar os bytes originais do corpo preservados antes do parse JSON no Nest; não reconstruir o payload a partir do JSON interpretado. Não confirmar eventos não autenticados.
- Mapear estados, identificadores, código Pix e expiração para o domínio. Aplicar webhooks e reconciliação pelas regras da SPEC 05.
- Configurar URL e credenciais por variáveis de ambiente; registrar limitações de staging e diferenças que afetem o fluxo.
- Se o gateway exigir uma URL pública para enviar webhooks, localhost não será acessível diretamente: usar um túnel, como ngrok, quando disponível e apropriado, ou validar a atualização por reconciliação em segundo plano. Registrar no README qual caminho foi efetivamente usado no teste e como reproduzi-lo em ambiente local; não alegar validação de webhook se apenas a reconciliação tiver sido testada.

## Critérios de aceite
- [ ] Com credenciais válidas, pagamento de teste é criado e seu estado é atualizado por webhook ou reconciliação.
- [ ] Tentativas repetidas respeitam a idempotência suportada pelo gateway e segredos não chegam ao navegador ou aos logs.
- [ ] Instruções de configuração e teste de staging constam no README.
- [ ] O README identifica se o teste usou webhook por URL pública, reconciliação ou ambos, e explica como reproduzir o caminho usado.
- [ ] Sem acesso ao staging, manter mock funcional e documentar explicitamente a integração real como pendente, sem alegar validação real.

## Registro da integração parcial — 29/12/2026

O staging oficial documenta respostas simuladas sem persistência; `GET /payments/:id` não consulta o estado criado. Foi aprovada a implementação parcial da criação e consulta, mantendo o mock como padrão para o fluxo completo. Não tratar a consulta demonstrativa como confirmação de pagamento. Como não foi encontrada garantia de idempotência de criação nem autenticação de webhook na documentação consultada, não reenviar automaticamente uma criação de resultado incerto e recusar webhooks de staging. As verificações realizadas e limitações estão registradas no README; a atualização confiável do estado por webhook ou reconciliação permanece não validada.
