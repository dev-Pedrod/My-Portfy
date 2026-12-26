# Busca global

- Endpoint autenticado `GET /search?q=&type=all|users|posts|portfolios&page=&size=`
  (módulo `search` do monolito modular), paginado por tipo, tamanho
  máximo 50 e termo mínimo de 2 letras (abaixo disso, resultado vazio).
- Usuários por username/nome (com headline do portfólio e
  `followedByMe` na mesma query, botão Seguir/Seguindo no card),
  postagens por
  título/conteúdo/categoria (a descrição saiu na #326 — V36) e
  portfólios por username, nome,
  headline, bio e conteúdo de seções visíveis (título, texto e itens).
- Usuário silenciado/bloqueado por quem busca (#264) some dos três
  tipos de resultado (anti-join NOT EXISTS na mesma query); o
  portfólio dele continua acessível direto pelo link.
- Ranking: correspondência exata, prefixo, parcial; postagens
  desempatam por recência. Somente dados públicos são projetados.
- Índices trigram (pg_trgm) nas colunas consultadas: migration V8.
- Portfólios (#838): a correspondência é resolvida por **pré-filtro
  de ids** — uma subconsulta plana por dimensão sobre a tabela
  indexada (dono/displayName/headline/bio do template; título/texto
  de seção visível; título/subtítulo/descrição de item de seção
  visível) e a query principal lê só os templates desses ids, com os
  filtros de visibilidade, a ordenação e a projeção de sempre, num
  único statement por chamada. Sem EXISTS aninhado por candidato:
  o custo cresce com o número de correspondências, não com o
  tamanho das tabelas. Comportamento observável idêntico ao anterior
  (resultados, ordenação, paginação), fixado pela suíte de
  equivalência `SearchPortfoliosEquivalenceIntegrationTest`.
- Front: tela `/busca?q=&type=` (termo e tipo na URL) com abas Tudo,
  Usuários, Postagens e Portfólios. Na aba Tudo o front dispara
  **três chamadas por tipo em paralelo** (`type=users|posts|portfolios`,
  #837) — nenhuma chamada `type=all` sai da tela; cada seção pinta
  quando a sua chamada volta, com skeleton, erro e tentar-de-novo
  próprios, em ordem fixa, e pagina com "ver mais" sem recarregar as
  outras. O `type=all` segue no servidor para outros consumidores.
  A busca da navbar leva para essa tela; nada é filtrado localmente.
