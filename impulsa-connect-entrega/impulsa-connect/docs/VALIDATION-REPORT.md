# Relatório de validação desta entrega

Data: 26/12/2026 (UTC-3)

## Ambiente e conexão

- Node.js 22.16.0
- npm 10.9.2
- Supabase `yshnkqgzcuwvcaexrxux`: `ACTIVE_HEALTHY`.
- No projeto Vercel autorizado `impulsa-admin-panel`, `SUPABASE_URL` e `SUPABASE_ANON_KEY` existem em Preview e Produção; os valores não foram copiados para o repositório.
- Há um registro de administrador da plataforma em `fid_platform_admins`. A aplicação usa o usuário e a senha Supabase Auth já existentes; nenhum novo administrador foi criado. O teste de senha/login real precisa ser feito pelo titular, sem compartilhar a senha.

## Resultados executados

- `npm run check`: aprovado; sintaxe de todas as funções API e service worker (43 arquivos).
- `npm test`: 12 testes automatizados aprovados.
- Push automático após concessão de selo e resgate foi incluído no código; depende de VAPID e consentimento push do cliente.
- Análise sintática/transpilação JSX com TypeScript disponível no ambiente: 0 diagnósticos em `src/main.jsx` e `src/ui.jsx`.
- `package.json` e `vercel.json`: JSON válido.
- Migrações: arquivos SQL criados e revisados estaticamente; não aplicados automaticamente ao banco nesta entrega.

## Bloqueio do build

`npm install` foi tentado duas vezes. A primeira tentativa excedeu o limite de execução; a segunda falhou com `EAI_AGAIN` ao resolver `registry.npmjs.org`. O ambiente não conseguiu acessar o registry npm. Sem instalar React, Vite, Supabase JS, Google APIs, PassKit, Web Push, Nodemailer e QRCode, não é possível executar o build real neste ambiente.

`npm run build` foi tentado e falhou porque o Vite ainda não está instalado. Não foi declarado build aprovado e não foi gerado `package-lock.json`. Em uma máquina com acesso à internet, rode `npm install`, `npm run check`, `npm test` e `npm run build`. O `npm install` criará o lockfile com as versões exatas já fixadas no `package.json`.

## Não testado com dados reais

- Login com a senha do administrador e renovação do refresh token em navegador.
- Confirmação de e-mail/SMTP e aprovação real de solicitação.
- Adesão de cliente, geolocalização e gravação de consentimentos depois de aplicar as migrações.
- Upload real no Storage e isolamento entre dois estabelecimentos.
- Envio push depois de cadastrar VAPID.
- Emissão Apple/Google Wallet depois de certificados/emissor.

Esses pontos estão explícitos para não confundir validação estática com teste ponta a ponta.
