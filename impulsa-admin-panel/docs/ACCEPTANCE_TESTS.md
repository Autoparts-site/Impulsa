# Testes de aceitação ponta a ponta

## Acesso
- [ ] Login admin válido.
- [ ] Login com senha incorreta retorna erro genérico.
- [ ] Usuário autenticado sem papel de admin não acessa painel.
- [ ] Sessão expirada não acessa rotas privadas.
- [ ] Logout revoga sessão e limpa cookies.
- [ ] Mutação sem CSRF retorna 403.
- [ ] Origem externa retorna 403.

## Estabelecimentos
- [ ] Listagem administrativa.
- [ ] Cadastro de estabelecimento.
- [ ] Upload de logo PNG, JPG e WebP.
- [ ] Upload acima de 2 MB bloqueado.
- [ ] Upload SVG/HTML bloqueado.
- [ ] Dados de um tenant não aparecem para outro.

## Portal
- [ ] Proprietário solicita cadastro.
- [ ] E-mail de confirmação é recebido.
- [ ] Solicitação fica pendente.
- [ ] Admin aprova/rejeita.
- [ ] Conta proprietária e vínculo são criados uma única vez.

## Financeiro
- [ ] Mensalidade e vencimento configuráveis.
- [ ] Pagamento manual confirmado e histórico gravado.
- [ ] Total recebido soma apenas pagamentos efetivamente pagos.
- [ ] Pendente após vencimento suspende o programa.
- [ ] Suspensão preserva clientes, cartões, selos e histórico.
- [ ] Pagamento regularizado reativa se não houver bloqueio manual ou outra pendência.
- [ ] Valor mensal 0 não gera suspensão automática.

## Fidelidade
- [ ] Criar programa e recompensa.
- [ ] Cadastrar cliente e emitir cartão.
- [ ] Emitir selo e validar regra.
- [ ] Resgatar recompensa uma única vez.
- [ ] Indicação concede selo a ambas as partes conforme regra.
- [ ] Cancelamento/estorno gera auditoria.
- [ ] Funcionário só executa permissões concedidas.
- [ ] Estabelecimento suspenso não emite selos nem resgata recompensa.

## Carteiras
- [ ] Link/QR de adesão é diferente do QR individual.
- [ ] Cliente sem Apple/Google Wallet consegue usar alternativa web.
- [ ] Remover passe não exclui perfil/histórico.
- [ ] Readicionar passe após troca de aparelho.
