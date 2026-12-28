# Especificação funcional — Impulsa Connect

## Perfis e acesso

1. **Administrador Impulsa**: administra a plataforma, estabelecimentos, solicitações, financeiro e suporte.
2. **Proprietário do estabelecimento**: gerencia seu próprio estabelecimento, programa, clientes, cartões, recompensas e equipe.
3. **Funcionários**: acesso por permissões específicas concedidas pelo proprietário/administrador do estabelecimento.

O isolamento entre estabelecimentos é obrigatório. Um estabelecimento nunca pode consultar ou modificar dados de outro. Clientes finais não criam conta no painel administrativo.

## Cadastro de estabelecimentos

- Link público de cadastro destinado exclusivamente a empresas/proprietários.
- Campos: nome do estabelecimento, nome do proprietário, e-mail, telefone, senha e confirmação.
- Confirmação de e-mail.
- Solicitação entra como pendente.
- Equipe Impulsa aprova ou rejeita.
- Ao aprovar, provisionar estabelecimento, assinatura e membro proprietário usando o fluxo seguro do backend.
- Upload do logotipo PNG/JPEG/WebP até 2 MB.

## Fidelidade

- Programas configuráveis por estabelecimento.
- Unidade principal: selos, não pontos genéricos.
- Modos: fidelidade por visita/ação e indicação/ganhe.
- Na indicação válida, indicador e amigo recebem selo conforme regra do estabelecimento.
- O estabelecimento escolhe quantidade de selos e recompensa.
- Exemplos: 10 cortes e próximo corte grátis; 5 visitas e recompensa configurada.
- Não aplicar expiração por padrão.
- Validação de selos no servidor; cancelamentos/estornos devem ter trilha de auditoria.
- QR de adesão do estabelecimento é diferente do QR individual do cliente.
- O cartão pode ser adicionado à Apple Wallet/Google Wallet quando integração e certificados estiverem configurados.
- Cliente pode remover o passe do aparelho sem perder cadastro/histórico; deve conseguir readicioná-lo.
- Alternativa web para aparelhos sem carteira digital.

## Financeiro e inadimplência

- Aba Financeiro independente da Visão geral.
- Exibir total efetivamente recebido, estabelecimentos pagos no mês, pendentes e suspensos.
- Histórico mensal por estabelecimento.
- Mensalidade configurável individualmente, vencimento padrão dia 15.
- Confirmação de pagamento manual pela equipe Impulsa nesta fase; não presumir gateway automático.
- Após vencimento e não pagamento de mensalidade positiva, suspender o programa/cartão temporariamente.
- Suspensão não apaga clientes, cartões, selos, recompensas nem histórico.
- Após regularização, reativar se não houver outra pendência ou suspensão manual.
- Estabelecimento sem mensalidade configurada (valor 0) não deve ser suspenso por cobrança inexistente.

## Proximidade e notificações

Apple/Google Wallet e sistemas operacionais têm limites próprios de relevância/localização. Não prometer notificação garantida em raio de 1 km. Geofencing confiável em segundo plano, multiplataforma, pode exigir aplicativo nativo e permissões específicas.
