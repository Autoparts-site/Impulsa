# Publicação segura

1. Confirme o projeto Vercel `impulsa-admin-panel` e o team autorizado `team_tq6YfM9PrXA6JTPP9qJIfX9a`.
2. Confirme `SUPABASE_URL` e `SUPABASE_ANON_KEY` já existentes em Preview/Production. A URL deve terminar em `yshnkqgzcuwvcaexrxux.supabase.co`.
3. Aplique as migrações `202612250001_public_access_analytics.sql` e `202612260001_customer_consent_public_enrollment_analytics_push.sql`, nessa ordem, apenas no projeto Supabase `yshnkqgzcuwvcaexrxux`, depois de revisar o SQL.
4. Execute os testes, build, fluxo de login administrativo e merchant, adesão pública, consentimentos, upload, financeiro e isolamento multi-tenant.
5. Configure SMTP, VAPID, Apple e Google somente quando o titular fornecer os dados.
6. Publique primeiro em Preview. Não promova para produção sem teste de ponta a ponta e revisão de segurança.

Não use os projetos Nova Ideia ou Ator.
