# Arquitetura

## Componentes

- `index.html`, `public/styles.css`, `public/app.js`: interface web responsiva.
- `api/[route].js`: API serverless executada no servidor Vercel.
- Supabase Auth: identidade e confirmação de e-mail.
- Supabase Postgres: dados e regras do produto no projeto Impulsa Connect.
- Supabase Storage: logos de estabelecimentos.
- GitHub: versionamento do código.
- Vercel: hospedagem e funções serverless.

## Fluxo de autenticação

1. Navegador envia e-mail e senha por HTTPS para `/api/login`.
2. Servidor autentica com Supabase Auth.
3. Servidor exige sucesso da RPC administrativa `fid_platform_list_merchants`.
4. Somente então define cookie de sessão `HttpOnly`, `Secure`, `SameSite=Lax`, prefixo `__Host-`.
5. Cookie CSRF separado é enviado ao navegador; operações mutáveis exigem header correspondente.
6. `/api/session` revalida usuário e papel administrativo.
7. Logout revoga sessão Supabase e limpa cookies.

## Autorização

A interface nunca é a barreira de segurança. Cada rota privilegiada deve autenticar e autorizar no servidor; RPCs administrativas devem repetir a verificação de papel no banco. Não confiar em metadados editáveis do usuário para autorizar operações.

## Multiestabelecimento

O banco central Impulsa Connect mantém os tenants. Operações de proprietário/funcionário precisam validar o vínculo do usuário com o estabelecimento e suas permissões em cada requisição. Aplicar RLS e validação server-side em todas as tabelas e RPCs.

## Carteiras digitais

A emissão Apple Wallet/Google Wallet depende de certificados, IDs de emissor, chaves e configuração específica. Esses segredos devem ficar apenas no servidor. Esta base documenta o ponto de integração, mas não inclui credenciais nem promete emissão ativa.
