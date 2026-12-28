# Segurança — Impulsa Connect

## Controles implementados

- `SUPABASE_ANON_KEY` é a chave pública; nenhuma service role key fica no bundle.
- Operações administrativas e de estabelecimento passam por API server-side e RPCs com autorização no banco.
- Sessão usa cookies HttpOnly, Secure, SameSite=Lax; access token de curta duração e refresh token em cookie separado.
- O servidor tenta renovar a sessão com `refreshSession` e atualiza os cookies com o refresh token rotacionado.
- Mutação exige Origin compatível com host do projeto ou com `APP_ORIGIN` configurado.
- Cabeçalhos CSP, HSTS, nosniff, frame denial, referrer policy e permissions policy.
- RLS habilitada nas tabelas novas; tabelas internas sem acesso direto por `anon`/`authenticated`; RPCs controlam o acesso.
- Funções `SECURITY DEFINER` novas têm `search_path` vazio e objetos qualificados por schema.
- Upload de logo limitado a 2 MB e tipos PNG/JPEG/WebP; política de Storage restringe a pasta ao merchant autorizado.
- Limite diário básico de adesões por fingerprint de IP com hash SHA-256; eventos de acesso deduplicados por UUID.

## Atenções antes da produção

- Revisar `get_issues` / Advisors após aplicar a migração e corrigir qualquer finding relacionado às funções/policies novas.
- Testar login real com a conta administrativa já cadastrada; o código não cria novo administrador.
- Testar sessão expirada e refresh token com usuário de homologação.
- Confirmar que as permissões `merchant.manage`, `customers.read`, `stamps.issue` e `rewards.redeem` estão atribuídas conforme os papéis existentes.
- Configurar rate limit adicional no Vercel Firewall ou serviço equivalente; a tabela de rate limit é defesa básica, não substitui proteção anti-bot.
- Não habilitar localização até revisar a base legal, aviso, retenção e processo de atendimento de direitos.
- Fazer teste de isolamento entre dois estabelecimentos e teste de usuário sem membership.
