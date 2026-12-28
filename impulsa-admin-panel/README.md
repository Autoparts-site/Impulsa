# Impulsa — Painel Administrativo

Base completa de aplicação para o painel administrativo da Impulsa Connect. O pacote organiza a aplicação web, API serverless, integração Supabase, documentação operacional, testes iniciais e checklist de implantação.

> **Importante:** este ZIP é o código-fonte inicial integrado ao modelo de dados conhecido do projeto. Ele não está publicado, não contém credenciais, não executa migrações automaticamente e precisa passar por configuração e testes autenticados antes de produção.

## Funcionalidades previstas e organizadas

- Login exclusivo da equipe Impulsa e encerramento de sessão.
- Cadastro público de estabelecimentos (proprietário/empresa), sem contas para clientes finais.
- Aprovação/rejeição de solicitações de estabelecimentos.
- Visão geral administrativa.
- Gestão de estabelecimentos e envio de logotipo.
- Financeiro separado: valores recebidos, estabelecimentos pagos, pendentes e suspensos, histórico mensal e ações de pagamento.
- Gestão de programas, clientes, cartões, selos e recompensas por estabelecimento.
- Estrutura para colaboradores com permissões específicas.
- Suspensão por inadimplência sem apagar clientes, cartões, selos ou histórico.
- Proteções de sessão, CSRF, validação de origem, cabeçalhos, validação de upload e autorização no servidor.

## Requisitos

- Node.js 20+
- Conta Vercel e GitHub
- Projeto Supabase **Impulsa Connect**
- Variáveis de ambiente configuradas na Vercel (não colocar segredos no GitHub)

## Desenvolvimento

```bash
cp .env.example .env
npm install
npm run check
npm test
npm run dev
```

## Variáveis

Veja `.env.example` e `docs/DEPLOY.md`.

## Limites de segurança

- Nunca configurar ou apontar este projeto para o Supabase Ator ou para o projeto Nova Ideia.
- O único banco autorizado para integração é o projeto **Impulsa Connect** (`yshnkqgzcuwvcaexrxux`).
- Não incluir `service_role` no navegador nem neste repositório.
- Não fazer migrações destrutivas sem revisão.
- A integração usa a chave pública/anon somente no servidor e valida autorização com RPCs administrativas existentes.

## Documentação

- `docs/PRODUCT_SPEC.md`: requisitos funcionais.
- `docs/ARCHITECTURE.md`: arquitetura e fluxo de dados.
- `docs/SECURITY.md`: controles e pendências de segurança.
- `docs/DATABASE.md`: RPCs/tabelas esperadas no Supabase.
- `docs/DEPLOY.md`: preparação e publicação.
- `docs/ACCEPTANCE_TESTS.md`: roteiro de testes de ponta a ponta.
- `docs/ROADMAP.md`: o que está implementado nesta base e o que falta concluir.

## Estado de entrega

Este pacote é um ponto de partida executável, não uma declaração de que todas as funções do produto foram homologadas. A configuração de autenticação, o mapeamento completo das RPCs de cada módulo e os testes com uma conta real de administrador ainda precisam ser concluídos.
