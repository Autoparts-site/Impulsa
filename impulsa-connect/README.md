# Impulsa Connect — pacote de desenvolvimento

Implementação do painel administrativo da Impulsa, portal dos estabelecimentos, adesão pública de clientes, cartões de fidelidade, consentimentos, métricas, notificações e pontos de integração Wallet.

> Este pacote é a entrega de desenvolvimento para a próxima etapa. Não é uma declaração de que os serviços externos estão configurados nem uma autorização para publicar em produção. O banco existente é o projeto Supabase `yshnkqgzcuwvcaexrxux` (**Impulsa Connect**). Não use este pacote com qualquer outro projeto.

## O que já está implementado no código

- Login separado para equipe Impulsa e estabelecimentos.
- Cookies de sessão `HttpOnly`, `Secure`, `SameSite=Lax`, access token e refresh token com rotação no servidor.
- Verificação de autorização no próprio banco por RPCs existentes.
- Cadastro público de estabelecimentos via Supabase Auth; trigger cria a solicitação pendente.
- Aprovação/rejeição pelo administrador; a RPC existente exige confirmação de e-mail antes de aprovar.
- Painel administrativo com estabelecimentos, status, assinantes únicos, pagamentos e acessos de QR/link.
- Financeiro com lançamento manual de pagamento, observações e suspensão/reativação administrativa.
- Portal do estabelecimento com programas, recompensas, pesquisa de clientes, concessão de selos, convite de equipe, upload de logo e ativação/desativação do programa de indicação.
- Adesão pública por QR/link com nome, telefone, cartão digital e indicação; quando habilitada, uma indicação válida concede um selo ao indicador e ao novo cliente.
- Consentimentos separados para termos, privacidade, marketing, localização e push; histórico versionado, renovação obrigatória quando a versão dos textos muda e revogação de permissões opcionais.
- Localização opcional via permissão do navegador; gravação aproximada (3 casas decimais) com expiração de 30 dias e remoção ao revogar.
- Tracking deduplicado de aberturas de link/QR sem registrar nome ou telefone; fingerprint de IP é armazenado apenas como hash para controle básico de abuso.
- Web Push com service worker, gravação de inscrição, avisos automáticos ao conceder selo/resgatar recompensa e campanhas manuais por VAPID quando configurado.
- Rotas de geração de passes Apple Wallet e Google Wallet, aguardando os certificados/emissor que pertencem à conta do titular.
- Recuperação de senha e atualização via link de recuperação Supabase Auth.

## Requisitos locais

- Node.js 20 ou superior (ambiente validado: Node 22).
- npm 10 ou superior.
- Acesso à internet para baixar as dependências do `package.json`.

## Instalação e execução

```bash
cp .env.example .env
# Preencha SUPABASE_URL e SUPABASE_ANON_KEY com os valores já existentes do projeto Impulsa Connect.
npm install
npm run check
npm test
npm run build
npm run dev
```

As rotas `/api/*` são atendidas por uma única função serverless Vercel (`api/[...path].js`). Os módulos originais foram preservados em `server/api/` e são despachados por uma lista explícita de rotas, reduzindo o número de funções detectadas sem alterar os caminhos HTTP. Para testar localmente com essas rotas, use `vercel dev` depois de conectar a CLI ao projeto correto ou configure um ambiente compatível com Vercel Functions. `npm run dev` serve apenas o frontend.

## Variáveis já existentes na Vercel

No projeto autorizado `impulsa-admin-panel`, já foram encontrados `SUPABASE_URL` e `SUPABASE_ANON_KEY` em Preview e Produção. A URL corresponde ao projeto `yshnkqgzcuwvcaexrxux`. O código não exige `APP_ORIGIN` para funcionar em um único domínio: valida a origem contra o host da requisição; `APP_ORIGIN` pode ser definido como uma lista separada por vírgulas para domínios adicionais.

A chave usada pelo navegador/servidor é a chave pública publishable/anon. Nenhuma `service_role` é embutida no código nem enviada ao navegador.

## Migração de banco

Aplique os arquivos `supabase/migrations/202612250001_public_access_analytics.sql` e `supabase/migrations/202612260001_customer_consent_public_enrollment_analytics_push.sql`, nesta ordem. O segundo é aditivo. Ele cria tabelas de consentimento, localização opcional, eventos de acesso, limite básico de adesão e inscrições push; cria o trigger de solicitação de lojista; cria RPCs públicas com validações e RPCs administrativas/merchant protegidas; e acrescenta políticas de upload de logo.

As migrações foram preparadas para o schema já existente e usam as tabelas e funções `fid_*` existentes. Elas ainda devem ser revisadas/aplicadas no projeto `yshnkqgzcuwvcaexrxux` antes de testar os novos fluxos. Não execute em `Nova Ideia`, `Ator` ou qualquer outro banco.

## Configuração de e-mail (etapa do titular)

O cadastro e a recuperação usam Supabase Auth. Para entregabilidade real, configure SMTP próprio no Supabase Dashboard → Authentication → SMTP Settings (host, porta, usuário, senha, remetente e nome). Em Authentication → URL Configuration, configure:

- Site URL: domínio final do painel.
- Redirect URLs: domínio final e URLs de Preview que realmente serão usadas, incluindo `/?recovery=1`.
- Templates de confirmação e recuperação em português.

Sem SMTP próprio, o remetente padrão do Supabase pode ter limites e não deve ser tratado como serviço de produção.

## Configuração de Web Push (etapa do titular)

Gere as chaves no terminal:

```bash
npx web-push generate-vapid-keys
```

Cadastre `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` nas variáveis do projeto Vercel (Preview e Produção). Nunca coloque a chave privada no frontend. O usuário final precisa conceder permissão no navegador; o cartão continua funcionando sem push.

## Apple Wallet (etapa do titular)

Necessário: Apple Developer Program, Pass Type ID, Team ID, certificado de assinatura e certificado WWDR. Exporte os certificados/arquivo da chave para Base64 e configure `APPLE_WWDR_CERT_BASE64`, `APPLE_SIGNER_CERT_BASE64`, `APPLE_SIGNER_KEY_BASE64`, `APPLE_SIGNER_KEY_PASSPHRASE`, `APPLE_PASS_TYPE_ID` e `APPLE_TEAM_ID`. Não comite certificados, `.p12`, `.pem` ou chaves no Git.

O modelo básico do passe está em `wallet/apple-model`. O passe só será assinado e emitido quando os dados e certificados válidos forem fornecidos.

## Google Wallet (etapa do titular)

Necessário: conta/emissor do Google Wallet, habilitação da API Google Wallet Objects e service account com acesso ao emissor. Configure `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64` e `WALLET_DEFAULT_LOGO_URL`. O JSON da conta de serviço deve ser Base64 e ficar somente em variável server-side.

## Política de dados e limitações conhecidas

- O aceite de termos e aviso de privacidade é obrigatório para aderir; marketing, localização e push são opt-ins separados.
- Localização é pedida somente quando o cliente marca a opção. O browser solicita permissão; o sistema armazena localização aproximada por até 30 dias e apaga ao revogar. Não há rastreamento oculto nem geofence em segundo plano quando a página está fechada.
- A métrica “assinantes” é a contagem de clientes distintos que possuem cartão. “Acessos” conta eventos de abertura de link/QR e não deve ser confundido com adesão.
- O registro de pagamento nesta etapa é manual pelo administrador. Não há gateway de cobrança automática conectado.
- A tela de equipe cria convites no banco. O envio automático do convite depende do SMTP e do template/fluxo de convite configurados; o código não deve afirmar que um e-mail foi entregue sem retorno do provedor.
- Apple/Google Wallet requerem certificados, emissor, revisão e credenciais externas.
- A localização e os dados de clientes exigem revisão jurídica e operacional dos textos e prazos de retenção antes do lançamento. O texto de política incluído é base técnica, não parecer jurídico.

## Validação executada

Verifique `docs/VALIDATION-REPORT.md` para os resultados reais de instalação, sintaxe, testes e build. Não publique em produção enquanto houver item bloqueante.
