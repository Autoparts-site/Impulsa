# LGPD e consentimentos

## Fluxo de adesão

1. O cliente informa nome e telefone para criar/recuperar seu cartão.
2. O aceite de Termos de Uso e do aviso de privacidade é obrigatório para criar o cartão.
3. Marketing é opcional e independente.
4. Localização é opcional e independente. Ao marcar, o navegador solicita a permissão de geolocalização. Se a permissão for negada, o cartão ainda pode ser criado sem gravar coordenadas.
5. Push é opcional e solicitado separadamente quando o cliente escolhe ativar notificações no cartão.

## Registro

`fid_customer_consents` é append-only no fluxo de aplicação: cada mudança cria uma nova linha com propósito, estado, versão do texto, origem, user-agent e data/hora. A preferência atual é o registro mais recente daquele propósito. As versões vigentes ficam na tabela protegida `fid_policy_versions` e são alteradas pelo administrador em Configurações. Ao alterar uma delas, o cartão identifica o aceite antigo e solicita novo aceite antes de liberar as ações do cartão.

`fid_customer_locations` armazena coordenadas arredondadas para 3 casas decimais, apenas se houve opt-in e permissão do navegador. A expiração padrão é de 30 dias. Linhas vencidas são removidas em novas adesões e quando o painel administrativo sincroniza; a revogação remove imediatamente a localização vinculada ao cartão. Para limpeza diária independente da abertura do painel, agende a RPC `fid_platform_purge_expired_customer_locations()` com Supabase Cron/pg_cron depois de habilitar o recurso.

## Direitos e atendimento

O estabelecimento é o controlador dos dados de seu programa e deve fornecer canal de contato, responder a pedidos de acesso/correção/exclusão/oposição e avaliar obrigações de retenção. A Impulsa atua como fornecedora da plataforma/operadora conforme contrato e operação efetiva. Definir formalmente papéis, contratos, canal, retenção e prazos antes de produção.

O texto exibido no app é um ponto de partida e deve ser revisado por profissional jurídico. A ANPD é a autoridade nacional; LGPD é a lei.
