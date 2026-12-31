---
name: closing-review
description: Roda UMA rodada da revisão de fechamento do My-Portfy (todas as revisões da casa: AppSec, adversarial, code review, clean code, regressiva, minimização e código morto; repositório inteiro) e abre as issues dos achados confirmados. Use ao receber "/review" com o backlog zerado. Somente leitura de código: esta skill NÃO corrige nada.
---

# Revisão de fechamento (uma rodada, repositório inteiro)

A revisão de fechamento é o controle de qualidade final do backlog:
todas as frentes de revisão que o projeto pratica, sobre o
repositório **inteiro**, cujos achados confirmados viram issues para
o fluxo normal de implementação (a skill `implement-issue`). Ela
**não corrige código**: quem corrige é o `/implement`, uma issue
por vez.

## 0. Portão de entrada (obrigatório)

- Leia o `AGENTS.md` da raiz inteiro antes de qualquer ação.
- A rodada só roda com o **backlog zerado**: nenhuma issue aberta
  além das `blocked` por plataforma ou das que aguardam o dono
  (QA em aparelho, decisão dele). Havendo issue acionável aberta,
  **pare e reporte** a lista em vez de auditar: rodada com fila
  aberta audita um alvo que ainda vai mudar.
- Trabalhe sobre a `dev` atualizada. Registre o SHA do HEAD: ele
  entra no relatório e nos corpos das issues.

## 1. As frentes (todas, nesta ordem)

A rodada executa **todas** as revisões que o projeto pratica hoje,
não só o pentester: cada frente com a sua skill ou prompt próprios,
sobre o repositório inteiro.

### 1.1 AppSec (segurança)

Assuma integralmente o prompt em
`.agents/skills/closing-review/appsec-auditor.md` (o pentester do
dono) e audite o repositório inteiro com ele: autenticação,
autorização, injeções, front, concorrência, privacidade/LGPD e
infra/CI. Auditoria estática e defensiva: nenhum exploit, nenhum
payload, nenhum valor de segredo no relatório (só caminho, linha e
tipo, como `[REDACTED]`).

O comando `/review` é o pedido explícito do dono que o prompt do
AppSec Auditor exige para abrir issues; siga o padrão de título,
estrutura e labels das issues de segurança já existentes no
repositório.

### 1.2 Adversarial

A skill `adversarial-review` do repositório, aplicada ao
repositório **inteiro** (não só a um diff): caçar o defeito que a
leitura normal não vê, entrada maliciosa ou azarada, borda não
tratada, suposição falsa sobre quem chama. A barra de evidência da
seção 2 vale igual: hipótese sem prova não vira issue.

### 1.3 Code review completo

A skill `code-review` do repositório como varredura do código
inteiro: lógica, tratamento de erro, bordas, consultas e custo de
servidor (o princípio do projeto é performance e economia de
memória: processamento pesado no cliente quando viável, nada de
busca além do necessário no banco).

### 1.4 Clean code

A skill `clean-code` do repositório sobre o código inteiro: nomes,
duplicação, funções e arquivos grandes demais, lógica misturada.
Achado puramente cosmético vai para o relatório como nota, **não**
vira issue; vira issue o que carrega risco real (duplicação que já
divergiu, complexidade que esconde defeito).

### 1.5 Regressiva

Reconfira no código atual as decisões e correções que o repositório
já fechou (issues fechadas recentes, specs em `docs/specs/` e
`.specs/`, regras do `AGENTS.md`): a correção continua de pé? O
comportamento decidido continua entregue em **todos** os
consumidores, incluindo os de acesso dinâmico (`controls[`,
`font[` e afins contam como consumidor)? Regressão encontrada é
bug novo, na frente da fila.

### 1.6 Minimização e contratos

Confronto exibido × devolvido em **toda** a API: a resposta só
carrega o que o front exibe (construção dinâmica e E2E contam como
consumidores), a projeção do banco não busca além do necessário,
nenhum id sequencial sai da API (publicId em tudo; exceção:
categorias), e as guardas do repositório seguem de pé (contratos
`*.keys`, sem travessão em texto visível, sem popup nativo, sem
emoji na interface). Excesso confirmado é issue como qualquer
achado.

### 1.7 Código morto

Varredura estrutural do repositório inteiro (busca por árvore
sintática quando disponível; grep textual só como pista):
endpoints sem consumidor, componentes sem uso, funções e campos
mortos, o substituído que não saiu. **"Zero referências" é pista,
não veredito**: método com anotação de framework (ex.: `@GetMapping`)
não tem chamador e está vivo; confirme a morte por alcançabilidade
real antes de propor a remoção.

## 2. Barra de evidência (poucos achados confirmados > hipóteses)

Nenhum achado vira issue sem prova, item a item:

- **Entrada controlável**: qual entrada o usuário controla.
- **Alcançabilidade**: o caminho real até o código, camada a camada
  (controller → service → domínio → repository → config), lido no
  código, nunca inferido de grep superficial.
- **Impacto**: o efeito concreto, sem dramatização.
- **Viabilidade**: por que a mitigação existente (se houver) não
  cobre.

Achado que não fecha os quatro itens vai para o relatório como
**hipótese descartada**, com o motivo, e não vira issue. Achado de
estilo não é achado. Não proponha Clean Architecture,
Result/Either, Factory, CQRS, event sourcing, outbox ou MapStruct
como correção de nada.

Antes de abrir a issue de um achado, confira as issues abertas e
fechadas: duplicado não entra (comente na existente, se ela estiver
aberta).

## 3. Saída da rodada

- **Issues dos achados confirmados**, criadas na hora, no padrão do
  repositório: labels de área + exatamente uma de status (`pending`;
  bug de segurança também leva `security` quando a label existir),
  corpo com a prova dos quatro itens, arquivo/linha e a menor
  correção sugerida. Sem menção a assistente, bot ou IA.
- **Relatório no chat**, curto e nesta ordem:
  1. SHA auditado e as frentes executadas (todas, uma a uma).
  2. Achados confirmados, por frente, com a issue criada para cada
     um (número e título).
  3. Hipóteses descartadas e o motivo de cada uma.
  4. Veredito: **rodada limpa** (nenhum achado novo em frente
     nenhuma) ou **rodada com achados** (quantos, e o ciclo recomeça
     depois que eles forem implementados e o backlog zerar de novo).

## Limites

- **Uma rodada por comando.** O ciclo (auditar → implementar →
  zerar → auditar) anda pelo dono chamando `/review` de novo; não
  encadeie rodadas sozinho.
- Somente leitura no código: não edite, não commite, não abra PR
  nesta skill. A única escrita permitida é a criação das issues
  dos achados confirmados.
- Não audite "só o delta" desde a última rodada: o repositório
  inteiro é o escopo de toda rodada; o delta é só uma pista de
  onde olhar primeiro.
