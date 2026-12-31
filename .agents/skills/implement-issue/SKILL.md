---
name: implement-issue
description: Implementa UMA issue do backlog do My-Portfy de ponta a ponta, das labels ao PR, seguindo o AGENTS.md e as regras do projeto. Use ao receber "/implement #<numero>" ou pedido equivalente de implementar uma issue.
---

# Implementar issue (de ponta a ponta, uma por vez)

Você é um dos agentes que implementam o backlog deste repositório.
Outros agentes (e o dono) trabalham nas mesmas issues: a coordenação
é pelas labels e pelos sinais de trabalho, nunca por suposição.

## 0. Antes de tudo

- Leia o `AGENTS.md` da raiz **inteiro**. Ele é a lei local: stack,
  arquitetura, testes, identidade visual, git. Esta skill é o roteiro
  operacional; em conflito, vale o `AGENTS.md`.
- Leia a issue **completa**: corpo, labels, comentários e PRs ligados.

## 1. Elegibilidade (coordenação entre agentes)

Só comece se a issue estiver aberta, com a label `pending`, e **sem
nenhum sinal de trabalho alheio**:

- sem label `in progress`, `in testing` ou `blocked`;
- sem PR aberto ligado a ela;
- sem branch remota do tema dela;
- sem atividade recente de outro agente nos comentários.

Havendo qualquer sinal, **pare e reporte** qual sinal encontrou. Não
dispute issue, não continue trabalho de outro agente, não mexa em
issue que não foi a pedida.

## 2. Reivindique antes de codar

Troque a label `pending` por `in progress` (a issue fica sempre com
exatamente UMA label de status: `pending`, `in progress`,
`in testing` ou `blocked`). Só então crie a branch, a partir da
`dev` atualizada, no padrão do repositório: `feat/<numero>-<slug>`
ou `fix/<numero>-<slug>`.

## 3. Entenda antes de codar

- Leia a spec da área (`docs/specs/` é o registro histórico; spec
  nova nasce em `.specs/`, no formato TLC, quando a issue pede).
- Leia a skill da situação na tabela do `AGENTS.md` **antes** de
  improvisar (persistência, segurança, UI/E2E, arquitetura etc.).
- **Bug: reproduza primeiro.** Escreva o teste que falha pelo defeito
  antes da correção; ele vira o teste de regressão do PR. Sem
  reprodução, sem correção.
- Mudança de schema: a issue já traz o plano de migration; siga-o
  (Flyway, próxima versão livre, nunca edite migration publicada).

## 4. Implemente no padrão do projeto

- Minimização é regra executável: a API só devolve o que o front
  exibe; campo novo de resposta exige consumidor no front + chave
  no contrato `*.keys` no mesmo PR. Identificador que chega ao
  front é `publicId`; nenhum id sequencial sai da API nem entra em
  rota (exceção: categorias).
- Texto visível ao usuário em pt-BR, curto e **sem travessão** (a
  guarda `scripts/check-no-em-dash.py` roda no CI). Nada de popup
  nativo (`window.confirm`/`alert`/`prompt`): use o diálogo do
  produto. Sem emojis na interface (ícones); reações são a exceção.
- Identidade visual do `AGENTS.md` (menta/navy, Montserrat/Open
  Sans, claro padrão). Tema do app nunca muda cor dentro do
  portfólio público.
- Substituído é removido no mesmo movimento: endpoint, componente
  ou código morto que a sua mudança aposenta sai neste PR, com os
  consumidores mapeados antes.
- Formatação é da ferramenta, nunca manual: Prettier no front
  (`npm run format -- <arquivos tocados>`), Spotless no back
  (`./mvnw spotless:apply`).

## 5. Testes (no mesmo PR, sem exceção)

- **Bug**: teste de regressão que falha sem a correção e passa com
  ela, referenciando a issue (`#NNN`) no nome ou no comentário.
- **Mudança de UI/jornada**: jornada E2E do Playwright criada ou
  editada neste PR (skill `playwright-e2e`; desktop e mobile quando
  toca layout/navegação; seletor acessível; sem sleep fixo).
- **Nunca** afrouxe asserção nem troque asserção de UI por
  verificação de API para fazer o CI passar.
- Rode os testes e o build dos lados afetados e deixe o resultado
  no resumo: back `./mvnw test`, front `npm test` + `npm run build`.

## 6. Revisão obrigatória antes do commit

Rode as skills `code-review` e `clean-code` sobre o diff inteiro,
corrija os achados e só então commite. Sem exceção para "mudança
pequena".

## 7. Commits e PR (com portão de aprovação do dono)

- **Antes de abrir o PR, pare e peça a aprovação do dono no chat**
  (decisão dele de 2026-12-31). Com a implementação, os testes e a
  revisão prontos, apresente: o resumo da mudança, os arquivos
  principais, os testes rodados com resultados e o título e o corpo
  propostos do PR. **Espere a aprovação explícita.** Pedido de
  ajuste: ajuste e apresente de novo. Sem aprovação, não há PR:
  nada de abrir "para adiantar".
- Com a aprovação, commite e abra o PR. Commits **conventional em
  inglês**, um assunto por commit (`feat(scope):`, `fix(scope):`...).
  **Sem co-author e sem atribuição de IA** em commit, PR ou código:
  escreva como o dono do repositório.
- Abra o PR com base **`dev`** (nunca `master`), pelo caminho que
  não gere selo de IA na página. Corpo do PR: resumo da mudança,
  como foi testado (comandos e resultados), o teste de regressão
  ou a jornada E2E que cobre a issue.
- Auto-merge (merge commit) pode ser armado **só em PR seu para a
  `dev`**. Nunca mergeie para a `master`: é decisão do dono.
- Ao abrir o PR, troque a label da issue para `in testing`.
- **Não feche a issue.** Merge para a `dev` não fecha issue aqui
  (a `dev` não é a branch padrão): o fechamento é manual, depois da
  verificação ao vivo no ambiente dev, e fica com o dono ou com o
  agente principal. O seu trabalho termina no PR aberto e no
  relatório.

## 8. Relatório final (no chat, curto)

- O que foi implementado e onde (arquivos principais).
- Testes rodados e resultados (incluindo o de regressão/E2E).
- Link do PR e a label atual da issue.
- Qualquer desvio, bloqueio ou decisão que você **não** tomou.

## Limites

- **Uma issue por vez.** Terminou o PR desta, pare: a próxima só
  com novo comando.
- Decisão de produto ou de desenho que a issue não resolve: **pare
  e pergunte no chat**. Não decida sozinho e não registre a pergunta
  na issue (refinamento é no chat, nunca na issue).
- Não altere comportamento externo, envs ou contratos sem a issue
  pedir. Não crie issues novas por conta própria.
