# Segurança

## Controles incluídos nesta base

- Cookies de sessão HttpOnly/Secure/SameSite com prefixo `__Host-`.
- CSRF por cookie + header para métodos mutáveis.
- Validação de origem.
- Cabeçalhos de segurança e CSP.
- Cache privado/no-store em API.
- Verificação de papel administrativo por RPC no servidor.
- Upload limitado a PNG/JPEG/WebP e 2 MB.
- Senhas nunca persistidas pela aplicação em texto puro.
- Segredos via variáveis de ambiente, nunca no frontend.
- Erros sem retornar tokens ou credenciais.

## Pendências obrigatórias antes de produção

- Implementar rotação segura de refresh token (esta versão mantém access token curto no cookie e exige novo login quando expira).
- Confirmar compatibilidade do fluxo de logout/revogação com as configurações atuais do projeto Supabase.
- Implementar rate limiting distribuído para login e recuperação (a camada Vercel Firewall deve ser configurada à parte; regra previamente discutida: 5 tentativas/IP/minuto).
- Habilitar proteção contra senhas vazadas no Supabase Auth.
- Revisar alertas `SECURITY DEFINER`, `search_path`, grants e `EXECUTE` de todas as funções.
- Revisar políticas RLS de todas as tabelas, views e buckets.
- Implementar auditoria de operações administrativas e alertas de login suspeito.
- Adicionar testes autenticados e de isolamento entre tenants.
- Configurar recuperação de senha com fluxo completo e página de redefinição; a API de envio de e-mail está incluída como base, mas a UI final precisa ser homologada.
- Fazer análise de dependências e fixar versão de Vercel CLI antes do pipeline de produção.

## Testes de abuso

Testar sem destruir dados: usuário não admin, sessão expirada, CSRF ausente, origem externa, ID de outro tenant, upload inválido/grande, chamadas repetidas, usuário suspenso e tentativa de reativação com mensalidade vencida.
