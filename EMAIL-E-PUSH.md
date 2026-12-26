# E-mail e notificações

## E-mail

Cadastro e recuperação de senha usam Supabase Auth. A solicitação de lojista é criada por trigger em `auth.users` com os metadados enviados no signup. O administrador só aprova depois que `email_confirmed_at` está preenchido.

Para produção, configure SMTP no Supabase Auth e os URLs/templates de confirmação e recuperação. Para o envio automático de convites da equipe, configure também as variáveis `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e `SMTP_FROM` na Vercel; as credenciais ficam apenas no servidor. A entrega de mensagens depende do provedor SMTP e da reputação do domínio.

## Web Push

O cliente pode ativar push no cartão após consentimento separado. A inscrição é gravada em `fid_push_subscriptions` e a rota server-side envia mensagens com `web-push`. A plataforma envia aviso automático quando o estabelecimento concede um selo ou registra um resgate; o painel também permite campanhas manuais para os clientes que autorizaram push. Se o cliente revogar, o histórico de consentimento recebe `granted=false` e a inscrição é desativada.

As chaves VAPID são variáveis server-side. Não coloque `VAPID_PRIVATE_KEY` em `VITE_*`, HTML, JavaScript do navegador ou repositório.

Push depende do suporte do navegador, permissão, service worker ativo e configuração VAPID. Lembretes recorrentes/agendados ainda precisam de um agendador e regras de frequência. Não equivale a geofencing confiável nem garante entrega imediata.
