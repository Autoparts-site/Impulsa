# Configuração e implantação

## 1. Preparar o repositório

Suba o conteúdo deste ZIP para `Autoparts-site/Impulsa`, preservando os arquivos e diretórios. Configure a branch `main`.

## 2. Conectar Vercel

O projeto autorizado é `impulsa-admin-panel` (`prj_hcU507brVtAkuV92TwMCfqwd88eD`) no time `team_tq6YfM9PrXA6JTPP9qJIfX9a`. Não selecionar nem modificar qualquer outro projeto.

Defina o diretório raiz como a raiz deste repositório. Configure o framework como Other/sem framework se a detecção automática não reconhecer a aplicação.

## 3. Variáveis de ambiente

Na Vercel, configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_ORIGIN`, `MAX_LOGO_BYTES` e `SESSION_MAX_AGE_SECONDS` nos ambientes apropriados. A chave deve ser a chave pública/anon, não `service_role`. Não cole segredos em issues, commits ou conversas.

## 4. Preview primeiro

- Fazer deploy Preview.
- Testar login com usuário administrativo.
- Testar sessão, logout, CSRF, origem e autorização.
- Testar lista de estabelecimentos e financeiro.
- Testar upload real de logo.
- Testar portal de cadastro e confirmação de e-mail.
- Conferir logs e erros.

## 5. Produção

Não promover automaticamente. Só publicar após os testes autenticados e a revisão dos contratos das RPCs. Preservar o deploy de produção atual até aprovação do novo preview.
