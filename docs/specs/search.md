# Busca global

- Endpoint autenticado `GET /search?q=&type=all|users|posts|portfolios&page=&size=`
  (módulo `search` do monolito modular), paginado por tipo, tamanho
  máximo 50 e termo mínimo de 3 letras (abaixo disso, resultado
  vazio sem tocar o banco — com 2 letras o índice trigram tem
  seletividade péssima e a busca curta é a que mais varre, #839).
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
- Postagens viajam no `PostResponse` do feed (#1141): a busca só
  escolhe e ordena os ids da página (a JPQL de correspondência) e
  a renderização é a projeção compartilhada do feed
  (`FeedPostProjection.projectByIds`, API pública do content
  sobre a mesma projeção do feed, do detalhe e dos salvos, sem
  a coluna de "seguido por mim", que a busca não exibe), para
  a tela montar exatamente o componente de post do feed. O DTO simplificado próprio da busca
  (`PostResult`) foi removido; usuários e portfólios seguem com
  os DTOs próprios da busca.
- Índices trigram (pg_trgm) nas colunas consultadas: migration V8.
- Aquecimento do cache de planos na subida (#1106): as JPQL de
  postagens e portfólios são executadas uma vez cada, em sequência,
  na inicialização (`SearchQueryWarmUp`, `@PostConstruct`, antes de
  o servidor aceitar requisições). O parse dessas JPQL pelo ANTLR
  do Hibernate acontece na primeira execução; frio e concorrente,
  ele explode o cache compartilhado de predição e reteve ~166 MB
  vivos até o OutOfMemoryError que derrubou a API em 30/12/2026.
  Parse sequencial prévio elimina o crescimento (provado em
  experimento local e no `SearchParseCacheMemoryTest`). A busca de
  usuários é SQL nativo e fica fora. Falha no aquecimento não
  impede a subida: só devolve o parse para a primeira busca real.
- Limites de tempo (#1002): cada consulta da busca tem teto de
  **8s** (hint `jakarta.persistence.query.timeout` aplicado a
  todas as consultas do `SearchRepository`) — consulta travada
  estoura rápido e vira o erro por seção que o front já trata,
  sem segurar conexão do pool. A transação readOnly é **por
  seção** (uma por método do repositório): a conexão só fica
  presa durante as consultas da própria seção, nunca durante a
  busca inteira. No cliente JDBC, `connectTimeout` de **5s** e
  `socketTimeout` de **20s** (propriedades do pgjdbc via
  `data-source-properties` do Hikari, em `application.properties`):
  leitura travada na rede falha em segundos em vez de vazar a
  conexão. O `statement_timeout` de 30s do servidor (V28) segue
  como trava final do lado do Postgres. Origem: incidente de
  2026-12-28 — a busca reteve conexões do pool (10) por 30s+,
  o health check entrou em timeout e a instância reiniciou.
- Front: tela `/busca?q=&type=` (termo e tipo na URL) com abas Tudo,
  Usuários, Postagens e Portfólios. Na aba Tudo o front dispara
  **três chamadas por tipo em paralelo** (`type=users|posts|portfolios`,
  #837) — nenhuma chamada `type=all` sai da tela; cada seção pinta
  quando a sua chamada volta, com skeleton, erro e tentar-de-novo
  próprios, em ordem fixa, e pagina com "ver mais" sem recarregar as
  outras. O `type=all` segue no servidor para outros consumidores.
  A busca da navbar leva para essa tela; nada é filtrado localmente.
  O front espelha o termo mínimo: com menos de 3 letras a tela
  mostra a ajuda "Digite pelo menos 3 letras para buscar." e
  nenhuma chamada sai (#839). O `AbortSignal` do React Query é
  repassado ao axios em cada seção: trocar o termo ou sair da tela
  cancela a requisição em voo no cliente, em vez de a chamada órfã
  terminar no servidor sem ninguém esperar (#839).
