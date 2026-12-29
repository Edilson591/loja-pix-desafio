# Integração com a API

- Configure `VITE_API_URL` conforme `.env.example` antes de iniciar o front-end.
- Na inspeção de `apps/api/src/main.ts`, a API não habilita CORS. Com o Vite na porta 5173 e a API na porta 3000, o navegador bloqueará chamadas entre as origens até que o back-end permita a origem do front-end. Ajuste necessário pelo responsável pelo back-end.
- Em 29/12/2026, a API não estava disponível em `localhost:3000`; os fluxos de aprovação, recusa, expiração, cancelamento e recuperação não puderam ser verificados de ponta a ponta. O trabalho das SPECs 04 e 05 está em andamento.
- As SPECs descrevem os dados, mas não especificam integralmente o formato JSON da tentativa atual nem da imagem QR. O front-end usa `current_attempt` e os campos atualmente apresentados pela API; exibe imagens QR em URLs HTTP(S) ou `data:image/`. Confirmar o formato final com o responsável pela API.
