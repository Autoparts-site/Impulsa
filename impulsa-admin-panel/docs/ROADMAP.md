# Estado da implementação

## Incluído neste ZIP
- Estrutura do projeto Vercel.
- Interface inicial responsiva com navegação: Visão geral, Estabelecimentos, Solicitações, Financeiro e Fidelidade.
- API serverless inicial com login, sessão, logout, consulta de estabelecimentos, resumo financeiro, recuperação de senha, cadastro público e upload de logo.
- Integração inicial com Supabase Auth, Storage e RPCs administrativas conhecidas.
- Documentação funcional, arquitetura, banco, segurança, deploy e testes.

## Ainda precisa ser concluído/homologado
- Confirmar contratos reais e payloads de todas as RPCs no projeto Impulsa Connect.
- Fluxo completo de aprovação/rejeição das solicitações de cadastro.
- Formulários completos de criação/edição de estabelecimentos e gestão de mensalidade/pagamentos.
- Gestão detalhada de programas, clientes, cartões, selos, recompensas, convites e equipe.
- Página visual de recuperação e redefinição de senha.
- Refresh token seguro e rate limiting distribuído.
- Testes autenticados e isolamento multi-tenant.
- Emissão real de Apple Wallet/Google Wallet (certificados e configuração).
- Teste visual e funcional em celular e desktop.

Este documento é deliberadamente transparente: os módulos acima estão especificados, mas não devem ser tratados como homologados apenas por estarem descritos.
