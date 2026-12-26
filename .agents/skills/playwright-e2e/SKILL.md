---
name: playwright-e2e
description: Testes E2E Playwright do My-Portfy. Leia em toda feature/mudança de UI ou jornada e em correção de bug de tela/fluxo; detalhes da suíte em docs/e2e.md.
---

# Playwright E2E (obrigatório em mudança de UI)

Regra central: feature nova ou mudança de comportamento/UI sem
teste E2E criado ou editado **no mesmo PR** não fecha. Se o teste
não faz sentido, o PR justifica em uma linha por quê. Detalhes da
suíte, stack e comandos: `docs/e2e.md`.

## Regras

1. **Jornada, não implementação.** Teste o que o usuário faz
   (cadastrar, publicar, comentar, reagir, editar portfólio,
   visitar perfil), com asserção no resultado visível. Bug de
   tela reportado se reproduz no Playwright antes da correção.
2. **Seletor acessível.** `getByRole`/`getByLabel`/`getByText`;
   `data-testid` só sem âncora acessível estável, nunca classe
   de estilo. Tela sem nome acessível é bug de acessibilidade:
   corrija a tela, não o teste. Botão repetido se escopa pelo
   contêiner/diálogo, não por `.first()` cego.
3. **Mobile obrigatório.** Fluxo principal roda em desktop e
   mobile; menu, drawer e editor são obrigatórios no viewport
   mobile. Layout que só foi conferido no desktop não está
   conferido.
4. **Stack descartável e isolamento.** Suíte roda na stack de
   `docker-compose.e2e.yml` (Postgres tmpfs, Mailpit, provedor
   de imagem local), nunca contra dev/produção. Teste que muta
   cria o próprio usuário descartável (`createConfirmedUser`);
   semente é só leitura e nenhum teste depende de ordem.
5. **Sem sleep fixo.** Espera é condição observável com
   auto-wait do Playwright (elemento, URL, resposta). Flaky se
   corrige na causa; quarentena é `test.fixme` com issue ligada,
   não retry infinito.
6. **Round-trip de verdade.** Salvar, recarregar e conferir que
   persistiu e que o público bate com o preview — o editor já
   retornou campo vazio com teste verde. Discard/cancelar também
   se testa revertendo.
7. **Armadilhas reais do cadastro e do editor.** Nome/username
   de teste só com letras (`NameValidator` rejeita dígito e
   símbolo); hashtag se escolhe no dropdown de sugestões, não só
   digitando o texto; busca precisa de dado semeado pelo próprio
   teste, não do que já existe.
8. **Regressão visual revisada.** Baseline nova/alterada é parte
   do diff e se revisa no PR (tolerância e formato em
   `docs/e2e.md`); screenshot surpresa não entra. Axe sem
   violação crítica nas páginas principais.
9. **CI é portão.** Smoke `@smoke` em todo PR, suíte completa no
   noturno, reporter `github` no CI para a falha aparecer como
   anotação. Falha de E2E bloqueia merge igual a CI vermelho;
   não pule teste para fechar issue.

## Checklist do PR

- [ ] Jornada nova/alterada com teste criado/editado neste PR
      (ou justificativa de uma linha)?
- [ ] Bug corrigido tem teste que falhava antes da correção?
- [ ] Desktop e mobile cobertos quando toca layout/navegação?
- [ ] Sem sleep fixo, sem depender de ordem/dado compartilhado?
- [ ] Round-trip salvar→recarregar conferido?
- [ ] Baselines visuais novas/alteradas revisadas?
