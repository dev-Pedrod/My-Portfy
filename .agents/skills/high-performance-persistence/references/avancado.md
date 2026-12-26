# Anexo avançado — High Performance Persistence

Detalhamento por tema das regras do núcleo (`../SKILL.md`),
extraído do estudo completo de *High-Performance Java
Persistence* (Vlad Mihalcea) cruzado com o My-Portfy. Princípios
reescritos, com capítulo do livro indicado para aprofundar.
Consulte ao desenhar: escrita em lote, concorrência, cache,
relacionamento novo, job/varredura ou tuning de pool.

## 1. Conexões e pool (caps. 1, 2 e 8)

- **O tempo de uma transação tem 5 parcelas**: adquirir a
  conexão, enviar statements, executar, devolver resultados e
  **ficar com a conexão parada** fazendo outra coisa. Otimizar
  a parcela errada não move o total. Chamada externa (e-mail,
  OAuth, upload) é sempre fora da transação.
- **Vazão × conexões tem teto e depois declina** (contenção +
  coerência). "Aumentei o pool e piorou" é o comportamento
  esperado passado do ponto ótimo. No Postgres, cada conexão é
  um **processo** no servidor: some os pools de todas as
  instâncias/ambientes antes de concluir que cabe.
- **Dimensionamento pela Lei de Little**:
  `conexões ≈ taxa de pico (req/s) × tempo médio de posse (s)`.
  A vazão do pool é `pool / tempo de posse` — encurtar a posse
  (query rápida, transação curta, zero ociosidade) aumenta a
  vazão do mesmo pool. A lei dá a média; rajadas formam fila,
  por isso o **timeout de aquisição é curto e finito** (fila
  sem teto + retry do cliente = tempestade sobre banco
  saturado).
- **Monitorar por p99, não por média**: tempo de aquisição,
  tempo de posse, conexões ativas e threads pendentes. Um
  tempo de posse máximo muito acima do p99 denuncia transação
  longa vazando — investigue a transação, não o pool.
- **Lifetime do pool menor que o timeout da infraestrutura**
  (Neon/proxy): lifetime maior gera "conexão morta" ao
  reutilizar. Pool **fixo**: não adotar pool que cresce sob
  pressão (a estratégia adaptativa de outras bibliotecas vai
  contra a curva de vazão acima).
- **Conexão se pega tarde e se devolve no fim da transação**
  (release `after_transaction`, o padrão certo no Spring).
  Pegar/devolver por statement multiplica o custo pelo número
  de statements.

## 2. Transações e isolamento (cap. 6)

- **O projeto roda em Read Committed** (default do Postgres).
  Ele impede leitura/escrita suja e nada mais: permite
  non-repeatable read, phantom, read/write skew e **lost
  update**. Pedir Read Uncommitted no Postgres é convertido
  em Read Committed em silêncio — não existe leitura suja
  barata aqui, e sendo MVCC, leitura já não trava escrita.
- **MVCC**: leitor vê snapshot e não bloqueia escritor; a
  única contenção estrutural é escritor × escritor na mesma
  linha. Consequência prática: o cuidado de concorrência se
  concentra em escrita concorrente na mesma linha (contadores!)
  — resolvida com incremento atômico, não com lock de leitura.
- **Transação longa no Postgres = bloat**: versões antigas das
  linhas moram na própria tabela e o vacuum só as remove
  quando nenhuma transação viva pode vê-las. Job longo,
  streaming longo e transação aberta esperando chamada externa
  incham a tabela para **todos** os leitores. Sintoma "a
  tabela ficou lenta com o tempo" pode ser dead tuples, não
  índice.
- **Repeatable Read no Postgres é snapshot da transação**
  (mata phantom, não write skew) e **aborta** em conflito
  (SQLSTATE 40001). Só entra para invariante **entre linhas**
  (ex.: unicidade lógica sobre um conjunto), sempre com
  **retry da transação inteira** programado — sem retry, vira
  500 aleatório sob concorrência. Serializable (SSI) idem,
  com abortos até por falso positivo. Nunca subir o isolamento
  global como resposta a anomalia pontual.
- **Read-only no Postgres é garantia do banco** (escrita é
  rejeitada), não dica — e é pré-condição para streaming com
  cursor. A transação precisa **nascer** read-only; marcar no
  meio não converte.
- **Fronteira na camada de serviço/caso de uso**, nunca no
  repositório. `REQUIRES_NEW` suspende a transação e pega
  **outra** conexão: com pool pequeno, aninhamento é receita
  de esgotamento. Rollback do Spring só é automático em
  exceção não checada — exceção checada sem `rollbackFor`
  commita parcial.
- **Durabilidade é default e ponto final**: commit = flush do
  WAL. Não afrouxar (`synchronous_commit=off`) sem requisito
  explícito de perda tolerável e gargalo comprovado.
- **O Persistence Context dá releitura estável dentro da
  sessão** (mesma instância, sem nova ida ao banco) — mas a
  instância pode estar velha se outra transação commitou no
  meio, e projeções na mesma transação veem o valor novo.
  Não misture as duas visões ao decidir regra de negócio.

## 3. Batching fino (caps. 3 e 13)

- **Batch JDBC agrupa N statements num roundtrip** — ganho já
  em lote pequeno. Tamanho se **mede**: comece em 10–30; lote
  gigante prolonga transação, segura locks e infla memória.
  O lote só fecha no flush: batch sem flush periódico é
  acúmulo em memória.
- **No Hibernate, batch é configuração**: `hibernate.jdbc.
  batch_size` (+ `order_inserts`/`order_updates`). Sem isso,
  nada agrupa. Só entra no mesmo lote quem usa o **mesmo**
  PreparedStatement: persistir pai e filho intercalados (o
  padrão da cascata) descarrega o lote a cada troca de tipo —
  `order_inserts` reordena por tipo (respeitando pai→filho)
  e restaura o agrupamento.
- **IDENTITY × batch**: com coluna identity o id só existe
  após o insert, então o Hibernate insere na hora, fora do
  flush — **insert em lote via ORM não existe** com essa
  estratégia. Update/delete em lote funcionam normalmente.
  Com sequence, o id vem antes e o insert espera o flush;
  o otimizador pooled pré-aloca faixas de ids com um
  roundtrip (alinhe `allocationSize` da JPA com o
  `INCREMENT BY` da sequence). Gerador por **tabela** é o
  pior dos mundos (lock de linha + transação separada por
  alocação): nunca no Postgres.
  - *Estado do projeto:* `DomainEntity` usa IDENTITY;
    batch+order **ligados** em 2026-12-24 (#666:
    `jdbc.batch_size=30`, `order_inserts`/`order_updates`),
    então update/delete em lote agrupam (provado por teste
    de contagem de statements); insert em massa continua por
    SQL direto (padrão atual das visualizações) até uma
    eventual decisão estrutural de migrar para sequence.
    Varredura dos fluxos de escrita em lote na mesma data:
    expurgo (`ExpiredDataPurge`) e marcação do digest
    (`markEmailSent`) já são bulk por predicado; a ingestão
    de visualizações já é SQL em lote; nenhum fluxo escreve
    em massa por loop de entidade hoje.
  - *Driver Postgres:* com `rewriteBatchedStatements=true` na
    URL, inserts em lote viram um comando multi-valores só —
    avaliar medindo, junto do batch do Hibernate.
- **Bulk por predicado** (`UPDATE`/`DELETE ... WHERE`) resolve
  no servidor e é ~10× o batch equivalente. É ferramenta de
  manutenção/limpeza (expirar tokens, expurgar vencidos), não
  de escrita de negócio: ignora Persistence Context, callbacks
  e `@Version` (ver seção 4).
- **Processamento em massa é fatiado**: unidades menores com
  commit próprio e critério de retomada (idempotência ou
  controle de progresso). Uma transação de 10 mil linhas
  raramente é requisito de negócio; o custo em locks, pool e
  vacuum é certo.
- **Entidade versionada em lote** depende de o driver devolver
  contagem por statement (`hibernate.jdbc.batch_versioned_data`,
  padrão ligado): exceção otimista espúria em lote sem
  concorrência pode ser o driver, não conflito.

## 4. Flushing e Persistence Context (cap. 12)

- **PC pequeno é a alavanca-mãe**: cada entidade gerenciada
  guarda um snapshot dos valores originais (~2× a memória) e o
  flush compara atributo por atributo de **todas** elas —
  custo O(entidades × atributos), mude uma ou mude todas.
  Só vira gerenciada a entidade que será modificada.
- **Read-only elimina snapshot e dirty checking** (sessão ou
  hint por query; no Spring, `@Transactional(readOnly=true)`).
  Risco simétrico: alterar entidade lida em read-only é
  **ignorado em silêncio** no flush — nunca misture leitura
  read-only e escrita no mesmo método.
- **A fila de ações tem ordem fixa**: remoção de órfãos →
  inserts → updates → coleções → deletes. Insert roda **antes**
  de delete: remover e recriar com a mesma chave única na
  mesma transação é violação de unicidade garantida. Prefira
  atualizar a linha existente; `flush()` manual entre os dois
  é remendo pontual (e quebra o agrupamento em lote).
- **Job em lote = flush + clear + commit por fatia.** Clear
  sem commit mantém transação e locks vivos; depois do clear,
  referências antigas estão detached — tocá-las como
  gerenciadas é bug.
- **Flush × query nativa**: via JPA, o flush automático roda
  antes de qualquer query; via API nativa do Hibernate, ele
  não infere as tabelas de um SQL nativo — leitura nativa após
  escrita pendente na mesma transação pode ver estado velho.
  Na dúvida, `flush()` explícito antes da leitura nativa.
- **Bytecode enhancement para dirty tracking**: ganho real só
  com PC grande medido. Não adotar por antecipação.

## 5. Fetching avançado (cap. 14)

- **EAGER é irreversível por query** — nem fetchgraph o
  suprime — e em query sem fetch explícito o Hibernate
  inicializa cada associação EAGER com um SELECT: **EAGER
  também é N+1**. Por isso a regra do núcleo não tem exceção
  "só essa aqui".
- **Uma coleção por join fetch.** Duas coleções independentes
  no mesmo join multiplicam linhas (produto cartesiano);
  com `List` dos dois lados o Hibernate nem executa
  (`MultipleBagFetchException`). As demais coleções vêm em
  query separada sobre a página de IDs.
- **`distinct` de JPQL não precisa ir ao SQL**: em join fetch
  de coleção, deduplicar só em memória
  (`HINT_PASS_DISTINCT_THROUGH=false`) evita etapa de
  agregação redundante no plano do Postgres.
- **`getReference` monta FK sem SELECT**: para criar filho
  referenciando o pai (comentário→post, reação→post), o proxy
  basta — o Hibernate preenche a FK pelo id. O proxy só é
  gratuito até chamarem um getter que não seja o id; e ele
  não valida existência (a FK estoura no flush).
- **Fetchgraph × loadgraph**: o primeiro **substitui** o grafo
  padrão da query; o segundo **soma** a ele. Confundir os dois
  muda o que é buscado sem mudar código de negócio.
- **Varredura legítima** (job/export sem paginação de tela):
  no Postgres, sem fetch size o driver baixa o resultado
  inteiro para a memória da JVM. Use
  `hibernate.jdbc.fetch_size` ~50–100 dentro de transação
  read-only — sabendo que cursor aberto segura conexão e
  snapshot (ver vacuum, seção 2). Para jobs, paginar por
  faixa de id em lotes com checkpoint costuma ser melhor que
  stream aberto.
- **Coluna pesada** (binário, texto longo raro): projeção
  resolve a leitura; se um fluxo de **edição** precisar da
  entidade sem a coluna, mapeie uma subentidade enxuta sobre
  a mesma tabela. `@Basic(fetch=LAZY)` só funciona com
  bytecode enhancement e é propenso a N+1 — evitar.
- **Contagem de statements inclui escrita**: o teste de
  orçamento deve afirmar também INSERT/UPDATE/DELETE por caso
  de uso — é ele que prova que o batch está agrupando de
  verdade (seção 9).

## 6. Modelo de dados e relacionamentos (caps. 9, 10 e 11)

- **Quem manda na associação é a FK do lado filho.**
  `@ManyToOne` no filho é a associação mais barata que existe:
  associar/desassociar é um insert/update com a coluna.
  Navegar do pai para os filhos é outra decisão (abaixo).
- **Coleção mapeada é dívida de volume desconhecido.**
  `@OneToMany`/`@ManyToMany`/`@ElementCollection` no pai
  significa "buscar todos os filhos" ao tocar a coleção —
  para sempre. Em domínio social (comentários, reações,
  seguidores: coleções sem teto), o padrão é **não mapear** e
  resolver com projeção paginada por caso de uso. Coleção
  mapeada só em agregado pequeno e fechado por natureza, com
  `mappedBy`, helpers que sincronizam os dois lados e
  `orphanRemoval` apenas onde o filho não tem vida fora do pai.
- **Armadilhas de mapeamento** (proibidas na prática):
  `@OneToMany` unidirecional sem `@JoinColumn` (o Hibernate
  inventa tabela de junção e, ao remover um elemento, apaga
  todas as linhas de junção do pai e reinsere as restantes);
  `@ManyToMany` com `CascadeType.REMOVE`/`orphanRemoval`
  (apagar um lado não pode apagar a entidade compartilhada);
  `@ElementCollection` para coleção viva (remoção = apaga
  tudo e reinsere).
- **Muitos-para-muitos de verdade = entidade intermediária**
  com dois `@ManyToOne` (e atributos do vínculo, se houver):
  remover vínculo é um delete na linha certa. É o desenho que
  o projeto já usa para follow/reaction/favorite — o livro o
  confirma como o de melhor desempenho.
- **Bag × Set × List**: `List` sem coluna de ordem é *bag* —
  mudanças podem degenerar em apaga-tudo-e-reinsere. `Set`
  pede `equals`/`hashCode` por chave de negócio estável:
  nunca sobre todos os campos, nunca sobre coleções, e o
  `hashCode` não pode mudar quando o id é atribuído (senão o
  elemento "some" do Set). Entidade sem chave natural usa id
  com cuidado ou hash constante — aceitável porque coleção
  gerenciada eficiente é coleção pequena.
- **`@OneToOne`**: no filho, `@MapsId` (PK do filho = FK do
  pai) elimina coluna e índice. No **lado pai** de um
  bidirecional, mesmo LAZY custa um select secundário por pai
  carregado (referência não admite proxy "vazio"): em
  listagem, é N+1 invisível à regra genérica. Prefira
  unidirecional a partir do filho ou query dedicada.
- **Herança de entidade é exceção**: serve para variar
  comportamento, não para compartilhar estrutura (composição/
  `@Embeddable` resolve). `SINGLE_TABLE` é a mais rápida, mas
  colunas de subclasse são anuláveis — obrigatoriedade só com
  CHECK sobre o discriminador na migration. `JOINED`
  multiplica joins em consulta polimórfica. `TABLE_PER_CLASS`
  vira UNION ALL e proíbe identity. `@MappedSuperclass` é o
  caso da `DomainEntity`: herança só no Java, banco sem
  saber — perde-se apenas consulta/associação polimórfica
  para a base, que o projeto não usa.
- **Tipos são decisão de memória e índice**: o tipo de banco
  mais compacto e certo por coluna; wrapper em coluna
  anulável; enum por **nome** (`@Enumerated(STRING)` — ordinal
  quebra em silêncio ao reordenar constantes); timestamp
  persistido em **UTC**, conversão de fuso na borda; UUID no
  Postgres é tipo `uuid` (16 bytes), nunca texto; tipo
  específico do Postgres (jsonb, inet, arrays) vale um
  `UserType` quando há ganho de espaço/operador.
- **Identificadores**: PK sintética, imutável, curta e
  sequencial — ela se repete em toda FK e todo índice. O
  desenho do projeto (id sequencial interno + `publicId` UUID
  só na API) é o recomendado pelo livro: o UUID aleatório não
  contamina FKs nem índices internos. Nunca promova o
  `publicId` a PK/FK "para simplificar".

## 7. Caching (cap. 15)

- **Estratégia se declara**: cache-aside (a aplicação gerencia
  os dois lados; no Spring, `@Cacheable`/`@CacheEvict`),
  write-invalidate (escreve na base e remove a entrada — o
  padrão do projeto), write-through, write-behind. Em
  cache-aside, **atualizar** a entrada após o commit abre
  janela de leitura velha; **invalidar** não — na dúvida,
  invalide.
- **Consistência é por caso de uso**: contador agregado tolera
  convergência eventual e atualização em lote; o que o
  usuário acabou de criar, ele precisa reler (read-your-writes)
  — invalidação síncrona na escrita; o que é crítico **fura**
  o cache e lê da base. Aplicar a garantia mais forte a tudo
  inviabiliza o cache; a mais fraca a tudo vira defeito
  percebido.
- **Efeito cascata da desnormalização**: agregado cacheado que
  embute dado mutável compartilhado (nome/avatar do autor)
  herda invalidação em onda a cada mudança desse dado. Embuta
  só o que é imutável ou pertence ao próprio agregado; o resto
  é identificador resolvido em lote na leitura. O extremo
  oposto (não embutir nada) devolve N+1 na leitura do cache —
  o critério é mutabilidade × compartilhamento.
- **Não-uso registrado — query cache do Hibernate**: invalida
  por tabela inteira a cada escrita, só guarda IDs de
  consultas de **entidades** (não alcança projeção DTO) e SQL
  nativo sem tabelas declaradas invalida tudo. Nas tabelas
  quentes do projeto (post, comentário, reação — escrita
  constante), o hit seria ~zero pagando custo de manutenção.
  Não ligar.
- **Não-uso por padrão — cache de 2º nível**: guarda entidade
  desmontada (estado próximo da linha), não o agregado que a
  tela consome; acelera `find`/navegação por entidade, que é
  justamente o caminho que a leitura por projeção evita. Só
  reavaliar para entidade de referência quase imutável
  (modo READ_ONLY) com estatísticas de hit/miss provando
  ganho. Coleção/query cache sem as entidades cacheadas não
  evitam ida ao banco — só trocam a forma dela.
- **O Postgres já cacheia** (shared_buffers + cache do SO) e
  nunca serve dado velho; no Neon free não controlamos esse
  ajuste — antes de cache externo novo, confira se o problema
  não é working set fora da memória ou índice faltando.
- **CDC** (logical decoding do Postgres) é a opção futura se
  vários sistemas precisarem reagir a mudanças da base. Com
  um consumidor só, invalidação direta é mais simples: não
  adotar por antecipação.

## 8. Locking e concorrência (caps. 6 e 16)

- **`@Version` é contador numérico monotônico** — nunca
  timestamp (relógio anda para trás; precisão empata eventos).
  O Hibernate gerencia a coluna: sem setter, sem mexer à mão.
  O update vira `WHERE id = ? AND version = ?`; 0 linhas =
  `OptimisticLockException` = **resultado de negócio esperado**
  (alguém editou antes), que vira 409/recarregar na borda —
  nunca 500 com stack trace.
- **Falso conflito**: uma versão global protege a entidade
  como bloco — quem edita o título e quem incrementa o
  contador colidem mesmo sem tocar o mesmo atributo. Por
  isso contador quente vive **fora** da entidade editável
  (tabela/entidade própria ou incremento atômico
  `SET count = count + 1` na linha de estatísticas). Retry
  cego de exceção otimista em laço é paliativo para edição
  humana, não para contador quente. Alternativa quando dividir
  não for viável: `@OptimisticLocking(DIRTY)` com
  `@DynamicUpdate` (o WHERE compara só os atributos alterados).
- **Detached sem versão não está protegido**: entidade lida
  numa requisição e religada em outra via `merge`/`update`
  perde o retrato da leitura; sem a **versão numérica viajando
  no DTO** e voltando no salvamento, a checagem não opera e o
  lost update é silencioso. Fluxo de edição = ler com versão →
  editar sem trava → salvar conferindo a versão.
- **Conversa longa** (abrir tela, pensar, salvar) nunca se
  protege com lock ou transação abertos — é o `@Version`
  acima. Lock pessimista dentro da conversa só na última
  transação curta, se for o caso.
- **Lock pessimista é exceção com regras**: transação curta e
  com o trabalho pronto; escopo definido **pela query**
  (lock em query com `JOIN FETCH` trava todas as linhas do
  resultado; cascata de lock a partir de entidade gerenciada
  não é confiável); **sempre com timeout**
  (`javax.persistence.lock.timeout`). Timeout zero = `NOWAIT`
  (falha na hora — sinal esperado de "já tem alguém aqui",
  não erro). **Filas de trabalho** (moderação, jobs pegando
  pendentes): `FOR UPDATE SKIP LOCKED` — cada worker pega
  itens distintos sem conflito; valide o SQL gerado, porque
  DISTINCT/GROUP BY/paginação podem degradar o skip em alguns
  dialetos.
- **Ordem de locks é convenção da aplicação**: fluxos que
  travam as mesmas tabelas adquirem locks sempre na mesma
  ordem global (ex.: por id crescente). Deadlock (40P01) é
  sintoma de ordens divergentes entre dois caminhos de
  código, não falha de infraestrutura — o banco só detecta e
  aborta um dos lados.
- **`OPTIMISTIC` explícito** agenda conferência de versão no
  commit (protege invariante que depende de outra entidade não
  ter mudado) — mas tem janela entre a leitura e o commit; se
  a invariante for crítica, combine com lock compartilhado.
  `OPTIMISTIC_FORCE_INCREMENT` envelhece a versão do pai
  quando um filho muda (útil se itens novos precisarem
  invalidar quem leu o agregado) — em entidade quente, vira
  conflito para todos os escritores do pai.

## 9. SQL nativo e Postgres (caps. 3, 4, 5 e 17)

- **SQL nativo é ferramenta de primeira classe**, não exceção:
  projeção complexa, recurso específico do banco (window
  functions, CTE), escrita atômica específica (upsert) e bulk
  por predicado são usos legítimos. Forçar JPQL a expressar o
  que ela não expressa custa queries a mais ou agregação em
  Java — agregação/ranking sobre conjunto grande com saída
  pequena pertence ao SQL (o gargalo é o transporte das
  linhas, não a CPU da aplicação). Conjunto pequeno e limitado
  por construção continua agregando em memória sem cerimônia.
- **Upsert `INSERT ... ON CONFLICT`** para unicidade sob
  concorrência: reação (usuário+post), visualização única por
  pessoa, salvar/dessalvar. Um comando atômico, sem janela
  select-then-insert e sem exceção de unicidade. Exige a
  constraint única de verdade no banco, e o ramo de update é
  desenhado (quais colunas mudam), nunca "sobrescreve tudo".
- **Sempre parâmetro ligado**: SQL montado por concatenação é
  injeção e ainda explode o cache de planos (que casa pelo
  texto exato). Poucas formas estáveis de query quente valem
  mais que SQL combinatorial por combinação de filtros.
  Embutir valor no texto só com evidência de plano ruim para
  um parâmetro enviesado (EXPLAIN nos extremos) e por
  mecanismo que tipe e escape — nunca à mão.
- **Keyset no Postgres é comparação de tupla nativa**:
  `(created_at, id) < (?, ?)` com o `ORDER BY` correspondente
  e desempate por id único (ordem total estável é
  pré-condição de qualquer paginação).
- **CTE no Postgres atual** (≥12) não é mais barreira de
  otimização como na época do livro — ainda assim, confira o
  plano antes de generalizar o padrão.
- **jOOQ/builder type-safe**: só entra se SQL dinâmico
  (filtros opcionais muitos) virar dor comprovada. O ganho é
  pontual; o custo (codegen, segunda stack de persistência) é
  permanente. Sem builder, o equivalente é teste de integração
  executando todo SQL nativo contra o banco real.
- **Streaming** é para varredura enorme com memória limitada;
  na maioria dos jobs, lote pequeno paginado com checkpoint
  é melhor que transação longa de streaming (seção 5).

## 10. Monitoramento e prova (caps. 4 e 8)

- **Revisar o SQL gerado faz parte do "pronto"** de qualquer
  feature que toque repositório/entidade — na hora em que é
  escrita, não quando produção reclamar.
- **Hibernate Statistics** separa tempo de conexão, de preparo
  e de execução — instrumento de diagnóstico e de teste de
  orçamento. (No projeto já está ligado para o painel de
  banco; o custo por query é um incremento em memória.)
- **Log de SQL via logger** (`org.hibernate.SQL`), nunca
  `show_sql` no console; formatação multilinha só em dev;
  comentários SQL embutidos nunca em produção. O log do
  Hibernate **não mostra valores** de parâmetros — para ver
  parâmetros, tempo real e tamanho de batch, o instrumento é
  **proxy JDBC** (datasource-proxy) em teste/dev, nunca ligado
  em produção sem filtro.
- **EXPLAIN (ANALYZE, BUFFERS)** com valores reais: custo
  estimado × linhas reais divergindo muito = estatística
  defasada/autovacuum, não SQL ruim — não reescreva a query
  para compensar estatística velha.
- **Cache de planos de query do Hibernate** (padrão 2048):
  se a aplicação tiver mais queries distintas que isso, paga
  recompilação no caminho quente — checagem pontual de
  configuração, ligada à regra de poucas formas estáveis de
  SQL (seção 9).
