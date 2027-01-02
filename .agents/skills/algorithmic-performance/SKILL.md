---
name: algorithmic-performance
description: Performance algorítmica do My-Portfy (tempo, espaço, alocação). Leia antes de escrever loop, busca, ordenação, agrupamento, regex ou renderização de lista que cresça com usuários/posts/comentários.
---

# Performance algorítmica

Servidor free (512 MB) e celular do usuário são o orçamento. Query
é a skill `high-performance-persistence`; aqui é o custo do código
em memória, no back e no front.

## Regras

1. **Big O antes do código.** Para entrada que cresce (feed,
   comentários, seguidores, busca), declare tempo e espaço
   esperados. Loop aninhado sobre coleções do usuário é O(n²) até
   prova contrária: junte por `Map`/`Set` (índice em memória)
   antes de procurar item a item.
2. **Estrutura certa antes de micro-otimizar.** Pertencimento e
   deduplicação: `Set`. Agrupar/contar: `Map` em uma passada.
   Ordenar uma vez, não dentro do loop. Busca binária só em
   coleção ordenada e estável.
3. **Não materialize o que pode fluir.** Prefira stream/paginação
   keyset a carregar lista inteira para filtrar, contar ou pegar
   os primeiros N. Contagem exibida vem agregada da query, não de
   `list.size()` depois de buscar tudo.
4. **Alocação é custo (GC e memória).** Em caminho quente, evite
   cópias defensivas, concatenação de string em loop
   (`StringBuilder`/join), stream com boxing desnecessário e
   objeto temporário por item. DTO de leitura enxuto, sem montar
   entidade para descartar.
5. **Regex sobre entrada do usuário é superfície de ataque.**
   Padrão com quantificador aninhado sobre texto controlável é
   ReDoS (achado #245 do pentester): limite o tamanho da entrada
   antes, prefira parser/validador linear ou padrão sem
   backtracking catastrófico, e teste com entrada adversarial
   longa.
6. **Front: render é algoritmo também.** Lista longa pagina ou
   virtualiza, nunca monta mil nós de uma vez. Memoize cálculo
   caro e componente de item estável; chave de lista é o id, não
   o índice. Imagem comprimida/redimensionada no cliente antes do
   upload, no tamanho de exibição.
7. **Bundle conta.** Dependência nova só com ganho comprovado e
   import pontual (tree-shaking); nada de biblioteca pesada para
   uma função. Confira o tamanho do build quando adicionar algo.
8. **Proibido otimizar sem medição.** Antes/depois com o mesmo
   fluxo e volume realista (log, profiler, tempo de resposta,
   contagem de statements). Otimização sem número é hipótese:
   não entra, ou entra declarada como tal no PR.

## Checklist antes de commit

- [ ] Tempo/espaço declarados para a entrada que cresce?
- [ ] Nenhum O(n²) escondido (loop com busca linear dentro)?
- [ ] Nada materializado inteiro para filtrar/contar/recortar?
- [ ] Regex sobre entrada do usuário limitada e sem ReDoS?
- [ ] Lista longa paginada/virtualizada; bundle conferido?
- [ ] Medição antes/depois registrada quando alega ganho?
