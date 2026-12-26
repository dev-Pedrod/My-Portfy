---
name: clean-code
description: Legibilidade obrigatória do My-Portfy em toda mudança de código, junto da code-review, antes de commit/push.
---

# Clean code (obrigatório em toda mudança de código)

Leia junto da skill `code-review`, antes de commit/push, sem exceção
para mudança pequena. Vale para o código que você escreveu e para o
trecho que você tocou — não reescreva arquivo alheio fora do escopo
da issue.

## Formatação é da ferramenta, nunca manual

- Front: `npm run format -- <arquivos tocados>` (Prettier, config
  do repo); `npm run format:check -- <arquivos tocados>` verde
  antes do push. Os scripts não têm caminho fixo de propósito:
  formatar ou checar o repo inteiro (`-- .`) só nos PRs de
  formatação em massa e na trava total do CI, nunca num PR de
  lógica.
- Back: `./mvnw spotless:apply`; `./mvnw spotless:check` verde
  antes do push.
- Nunca ajuste espaço, quebra de linha ou indentação na mão para
  "ficar bonito": se o formatador brigou com o seu trecho, o
  formatador vence. Código grudado, sem espaço ou sem quebra de
  linha entre trechos não entra — o CI reprova.
- Linha em branco separa blocos lógicos (validação, regra,
  persistência, retorno), uma só, sem exagero.

## Nomes

- Nome revela intenção: quem lê sabe o que é e para quê sem abrir
  a implementação. Sem abreviação inventada, sem `data`, `info`,
  `manager`, `helper`, `util` genérico.
- Booleano lê como pergunta: `is`, `has`, `can`, `should`.
- Função é verbo + objeto (`publishPost`, `findAuthorById`);
  classe/componente é substantivo do domínio.
- Constante nomeada em vez de número ou texto mágico solto no
  meio da regra.
- Nome em inglês no código, como o restante do repo; texto de UI
  em pt-BR.

## Funções e componentes

- Uma responsabilidade por função, um nível de abstração por
  função: ou orquestra chamadas, ou executa detalhe — não os dois
  misturados.
- Guard clause primeiro: valide e saia cedo em vez de aninhar
  `if` dentro de `if`. Mais de dois níveis de aninhamento é sinal
  de extrair função.
- Poucos parâmetros: passando de três, agrupe num objeto/DTO com
  nome. Parâmetro booleano que muda o comportamento da função
  vira duas funções.
- Sem efeito colateral escondido: função que lê não grava, função
  que calcula não notifica.
- Componente React: props tipadas, sem lógica de negócio no JSX,
  handler nomeado em vez de função anônima longa inline.

## Duplicação e código morto

- Regra dos três: duplicou duas vezes, tolera; na terceira,
  extrai — e só abstrai onde há variação ou regra real, nunca
  por estética.
- Código morto sai no mesmo PR: import não usado, função sem
  chamada, branch inalcançável, comentário de código velho.
- Não copie bloco entre módulos para "não acoplar": se a regra é
  a mesma, ela mora num lugar só.

## Comentários

- Comentário explica o porquê (decisão, restrição, armadilha),
  nunca o quê — o quê o código já diz.
- Sem comentário óbvio, sem TODO sem issue, sem código comentado.

## O que NÃO fazer em nome de limpeza

- Não mude comportamento, contrato de API, campo JSON, coluna ou
  rota numa refatoração de legibilidade. Renomear símbolo interno
  pode; renomear o que o mundo externo vê, não.
- Não introduza Clean Architecture, Result/Either, Factory, CQRS,
  event sourcing, outbox ou MapStruct como "limpeza" (ver
  `docs/architecture.md`).
- Não misture formatação em massa com mudança de lógica no mesmo
  commit/PR: formatação vai sozinha, para o diff de lógica
  continuar revisável.
- Não reordene arquivo inteiro nem troque estilo que o formatador
  já decidiu.

## Saída

Reporte junto da `code-review`: formatadores rodados com resultado
(`format:check`/`spotless:check` verdes), renomeações e extrações
feitas e por quê, e confirmação de comportamento inalterado
(testes/build verdes).
