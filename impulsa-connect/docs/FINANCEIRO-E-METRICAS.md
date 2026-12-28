# Financeiro e métricas

- **Recebido:** soma de pagamentos marcados como pagos; o fluxo atual é confirmação manual.
- **Pagamento:** estado do lançamento mais recente por estabelecimento, com competência, valor e observações.
- **Assinantes:** `subscribers_count`, clientes distintos com pelo menos um cartão.
- **Cartões:** total de cartões, que pode diferir de assinantes se a pessoa tiver mais de um programa.
- **Acessos:** eventos deduplicados de abertura do link/QR. Não contam como assinantes.
- **Status:** ativo, pendente ou suspenso; suspensão não apaga clientes nem selos.

A função `fid_platform_access_counts()` exige administrador da plataforma e agrega eventos por estabelecimento.

A reconciliação de vencimentos existente (`fid_platform_sync_overdue`) é executada ao carregar/atualizar o painel administrativo. Um agendamento em background independente da abertura do painel ainda precisa ser configurado como rotina Cron antes de prometer suspensão automática 24/7.
