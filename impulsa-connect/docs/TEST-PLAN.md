# Plano de teste ponta a ponta

1. Login admin com a conta já cadastrada e confirmada em `fid_platform_admins`.
2. Verificar listagem de estabelecimentos e RPC de pagamentos.
3. Testar criação de solicitação com email de teste, confirmar email e aprovar como admin.
4. Login do proprietário e confirmação de contexto do merchant.
5. Criar programa, recompensa, carregar logo e baixar QR.
6. Abrir QR em navegador privado, testar aceite obrigatório, marketing/localização opcionais e adesão.
7. Verificar cartão, saldo e código público; reabrir no segundo dispositivo.
8. Revogar marketing/localização/push e confirmar histórico de consentimento.
9. Conceder selo, resgatar recompensa e validar ledger/auditoria.
10. Testar isolamento: usuário de merchant A não lê nem altera merchant B.
11. Registrar pagamento, suspender/reativar estabelecimento e validar que dados de clientes permanecem.
12. Forçar expiração do access token e validar refresh cookie; revogar sessão e validar logout.
13. Configurar VAPID e testar push em navegador compatível.
14. Configurar Apple/Google Wallet e validar passes com contas de teste.
