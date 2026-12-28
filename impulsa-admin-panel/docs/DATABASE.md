# Contrato conhecido do banco — Impulsa Connect

**Projeto permitido:** `yshnkqgzcuwvcaexrxux` (`https://yshnkqgzcuwvcaexrxux.supabase.co`).

## Entidades conhecidas

- `fid_merchants`
- `fid_programs`
- `fid_cards`
- `fid_customers`
- `fid_members`
- `fid_member_invites`
- `fid_subscriptions`
- `fid_audit_log`
- `fid_platform_payments`

## RPCs conhecidas

- `fid_platform_create_merchant(p_name,p_slug,p_phone,p_email)`
- `fid_platform_list_merchants()`
- `fid_my_merchant_context()`
- `fid_get_merchant_dashboard(p_merchant_id)`
- `fid_list_merchant_programs(p_merchant_id)`
- `fid_create_program`, `fid_update_program`, `fid_create_reward`
- `fid_create_member_invite`, `fid_accept_member_invite`
- `fid_issue_stamps`, `fid_redeem_reward`, `fid_staff_find_customer`
- `fid_register_customer_card`
- `fid_platform_list_payments(p_merchant_id)`
- `fid_platform_set_payment(p_merchant_id,p_period_month,p_amount,p_paid,p_suspend_access,p_notes)`
- `fid_platform_set_merchant_access(p_merchant_id,p_suspended,p_notes)`
- `fid_platform_sync_overdue()`
- `fid_platform_set_merchant_logo(p_merchant_id,p_logo_path)`

## Financeiro

- Vencimento padrão: dia 15.
- `billing_amount` inicia em 0; mensalidade deve ser configurada por estabelecimento.
- Pagamentos são confirmados manualmente pelo administrador nesta fase.
- O sync de inadimplência cria cobranças pendentes e suspende acesso conforme regras existentes.

## Observações de integração

O formato de retorno de algumas RPCs pode variar (JSONB array ou objeto envelopado). Confirmar schemas e contratos no banco antes de expandir endpoints. Não executar migrações automaticamente a partir deste repositório. Não alterar bancos ou organizações não autorizados.
