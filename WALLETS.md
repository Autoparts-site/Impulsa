# Apple Wallet e Google Wallet

As rotas de servidor estão preparadas, mas não emitem passes até que o titular configure os dados externos.

- Apple: `GET /api/wallet/apple?token=<public_token>` retorna um `.pkpass` assinado. Precisa de WWDR, certificado de assinatura, chave privada, Pass Type ID e Team ID.
- Google: `GET /api/wallet/google?token=<public_token>` cria/consulta classe e objeto de fidelidade e redireciona para o link `pay.google.com/gp/v/save`. Precisa de issuer ID, API habilitada e service account.

A emissão real deve ser validada com cartões de teste e contas de desenvolvedor antes de anunciar suporte público. O objeto Google Wallet atualiza o saldo ao abrir novamente o link de adição. O passe Apple nesta entrega é gerado e assinado, mas o serviço de atualização push de passes Apple (APNs/web service) ainda exige implementação/configuração adicional. O cliente sempre precisa confirmar a adição à carteira.
