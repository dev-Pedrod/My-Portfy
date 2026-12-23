# Validation — #458 — Fundação do login social

- Back: suíte de integração do fluxo com provedor falso —
  cadastro verificado abre sessão e cria identidade; login repete
  sem duplicar; vínculo grava na conta da sessão; conflito de
  e-mail não cria sessão nem mescla; e-mail não verificado não
  confirma a conta; `state` errado/adulterado e cookie pendente
  adulterado falham; desvínculo do último meio de entrada é 422.
- Busca no código e nos logs de teste: nenhum token de provedor,
  código de autorização, `code_verifier` ou segredo persistido ou
  logado.
- `ArchitectureBoundaryTest` verde; quarentena sem entradas novas.
- Front: Vitest do card de contas conectadas (lista, conectar,
  desconectar, erro da guarda) e da mensagem de conflito no login.
- E2E: jornada `social-login.spec.ts` com provedor falso (@smoke).
- QA visual desktop/mobile da tela de Configurações: pendente de
  ambiente publicado após o merge (registrado no fechamento).
