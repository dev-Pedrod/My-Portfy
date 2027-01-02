# AGENTS.md — guia para agentes e desenvolvedores

My-Portfy: plataforma para criar portfólio pessoal e compartilhar na
comunidade (feed). Monorepo com front e back separados.

## Stack

- **Back** (`myportfy-backend/`): Java 21, Spring Boot 3.4, Spring
  Security + JWT (cookie httpOnly + Bearer), JPA/Hibernate, Flyway,
  PostgreSQL (H2 nos testes), Maven wrapper.
- **Front** (`myportfy-frontend/`): Vite, React 19, TypeScript strict,
  styled-components 6, axios, Vitest.
- **Deploy (branch `dev`)**: Netlify (front + proxy `/api`) → Render
  free (back Docker, dorme após ~15 min) → Neon Postgres free.
  Imagens: Cloudinary free (S3 fallback). E-mail: Brevo free
  (Resend → SMTP fallback). Detalhes no README e em
  `docs/architecture.md`.

## Como rodar e testar

```bash
# Back (precisa de JWT_SECRET; perfil test usa H2)
cd myportfy-backend && JWT_SECRET=<segredo-longo> ./mvnw spring-boot:run
cd myportfy-backend && ./mvnw test          # suíte completa
# Front
cd myportfy-frontend && npm install && npm run dev
cd myportfy-frontend && npm test            # Vitest
cd myportfy-frontend && npm run build       # typecheck + build
# Tudo via Docker (back + banco)
docker compose up --build
```

CI (`.github/workflows/ci.yml`) roda back (`./mvnw verify`), front
(testes + build) e o smoke E2E do Playwright em push/PR para
`master` e `dev`; a suíte E2E completa roda no workflow noturno.
Não quebre o CI.

## E2E obrigatório em mudança de UI

Toda feature ou mudança de UI cria ou edita a jornada E2E
correspondente no mesmo PR — feature de UI sem teste E2E
criado/editado não fecha. Stack descartável, seletor por papel/texto
acessível, isolamento por usuário descartável e como adicionar
jornada: `docs/e2e.md`.

## Teste de regressão obrigatório em correção de bug

Toda correção de bug entra, **no mesmo PR**, com o teste que
reproduz o defeito: o teste falha sem a correção e passa com ela.
Bug sem teste de regressão não fecha — a issue só fecha citando o
teste que o cobre.

- O teste mora no nível onde o bug vive: integração ou unidade do
  back para regra/endpoint/dado; unidade do front para
  componente/estado; Playwright (E2E) para jornada e comportamento
  de tela/fluxo.
- O teste referencia a issue no nome ou no comentário (`#NNN`), para
  a cobertura ser auditável por busca no código.
- Vale para bug novo e para bug reaberto: reabriu, o teste que
  faltava (ou o que parou de cobrir) entra junto da nova correção.
- Exceção declarada: defeito sem reprodução automatizável (ex.:
  renderização puramente visual) — o PR declara a exceção e a
  evidência de QA manual (print desktop/mobile) substitui o teste.
  Silêncio não é exceção.
- Bugs já corrigidos antes desta regra entram pela issue guarda-chuva
  de cobertura retroativa: auditar um a um, escrever o teste que
  falta e, se um teste revelar que o bug voltou, reabrir como bug
  novo na frente da fila.

## Testar como usuário antes de dar como pronto

Fluxo novo ou corrigido só está pronto depois de navegado como um
usuário real no ambiente publicado, em todos os cenários: caminho
feliz, cada erro esperado e as bordas, com conta de verdade.
Suíte automatizada verde não substitui essa navegação: teste com
dependência simulada pode passar enquanto o caminho feliz quebra
no ambiente real. Sem a navegação completa, o fluxo não é
reportado como pronto.

## Minimização executável — guarda de contrato das respostas (#927)

A API só devolve o que o front exibe (auditoria de minimização,
rodada 1). Isso é regra executável, não revisão humana: cada
resposta distinta tem um contrato de forma em
`myportfy-backend/src/test/resources/contracts/<resposta>.keys`
(conjunto exato de chaves do JSON, raiz e objetos aninhados),
afirmado pelos testes em `**/api/contract/`, que rodam no
`mvn verify` do CI.

- Campo de resposta novo só entra no mesmo PR com (i) consumidor
  no front identificado e (ii) a chave adicionada ao contrato.
  Campo sem consumidor não entra; campo removido sai do contrato
  no mesmo PR.
- A fixture do teste de contrato preenche os campos condicionais
  (`NON_NULL`) da resposta — foto, autor do post, visibilidade
  pública etc. — senão o contrato fica cego justamente para os
  campos que só às vezes saem.
- Contrato quebrou sem querer? É a guarda funcionando: ou o campo
  é excesso (remove), ou é deliberado (consumidor + contrato no
  mesmo PR).
- Identificador que chega ao front é sempre o `publicId` (UUID):
  nenhum id sequencial do banco sai numa resposta nem é aceito
  numa rota (id numérico em rota é 404), e link de e-mail também
  usa `publicId`. Exceção consciente: categorias não precisam de
  `publicId`.

## Mudança de contrato e smoke pós-publicação (#630)

Mudança de contrato (campo, rota ou formato que front e back
compartilham) sobe em **expandir → migrar → contrair**, nessa ordem:
o back primeiro aceita os dois formatos (ou mantém o campo antigo),
o front migra, e só então o formato antigo some. Back e front da
mesma mudança sobem juntos, ou o back mantém compatibilidade até o
front publicar — na janela de deploy, o ambiente roda back novo com
front antigo (e o contrário), e essa combinação precisa funcionar.

Nas jornadas críticas do CI, **é proibido trocar asserção de UI por
verificação de API** para fazer o CI passar: se a UI da branch não
acompanha o contrato, o PR espera o front correspondente ou mantém
compatibilidade. A adaptação, quando inevitável, é exceção registrada
na issue — nunca o caminho silencioso. (Origem: a tela branca de
24/12, em que o back sem o campo `replies` quebrou o front publicado
e nenhum teste pegou.)

A suíte `e2e-live/` (config `playwright.live.config.ts`) roda contra
o ambiente dev publicado e cobre as jornadas que não podem quebrar;
a rotina de monitoramento a executa e alerta em falha.

## Arquitetura (resumo — detalhes em docs/architecture.md)

- **Provedores plug-and-play** (Strategy + beans): imagens
  (`ImageStorageProvider`: Cloudinary 10, S3 20) e e-mail
  (`EmailProvider`: Brevo 10, Resend 20, SMTP 30). Provedor novo =
  uma classe `@Component` + envs + teste; **nunca** adicione `if` de
  provedor em service/controller.
- Controllers finos; regra de negócio em services; conversão
  entidade↔DTO só em `mappers/` (explícita, sem ModelMapper).
- Injeção **por construtor** sempre (sem field injection/`@Autowired`
  em campo). Configuração via records em `config/properties/`
  (sem `@Value` espalhado).
- Erros: subclasse de `DomainException` com status + código estável;
  o handler global traduz. Não retorne erro ad-hoc no controller.
- Usuário logado: `authentication/application/CurrentUserProvider` (não leia
  `SecurityContextHolder` fora dele e do filtro JWT).
- Efeito colateral de cadastro/fluxo: evento de domínio + listener
  (ex.: `UserRegisteredEvent`), não chamada direta entre services.
- Interfaces de service só com operações reais (nada de stub
  retornando `null`).
- Specs de comportamento existentes ficam em `docs/specs/`
  (registro histórico); leia a spec da área antes de mexer nela.
  Spec nova nasce no formato TLC — ver "Spec-driven development
  (SDD)" abaixo.

## Spec-driven development (SDD)

O método de desenvolvimento guiado por especificação do projeto é o
**TLC Spec-Driven v5.1.0**, vendored em
`.agents/skills/tlc-spec-driven/` (o `SKILL.md` da pasta é o ponto
de entrada). Todo agente que trabalha neste repositório usa essa
versão vendored; mudança no método entra por pull request, como
qualquer outra mudança.

- Spec nova nasce no formato TLC, no layout `.specs/` que a skill
  define. Formato vivo é um só: o TLC.
- As specs existentes em `docs/specs/` ficam como registro histórico
  e **não** são migradas. O formato caseiro anterior (constituição +
  spec/plan/tasks/validation) está aposentado para trabalho novo.
- O hook opcional de `commit-msg` da skill **não** é adotado.
- Atribuição: TLC Spec-Driven, de Felipe Rodrigues (Tech Leads
  Club), sob licença CC-BY-4.0, conforme o frontmatter do `SKILL.md`
  da skill.

## Identidade visual (não mudar sem o João aprovar)

Claro, verde-menta `#A0F3D0`/`#5CEBAE`, navy `#101522`, fundo
`#FCFCFC`, Montserrat (títulos) + Open Sans (texto), ilustrações flat
estilo unDraw, formas arredondadas. Nada de tema dark genérico.
Texto de UI em pt-BR. Sem botão/feature fake: se o back não suporta,
não mostre na tela.

Texto visível ao usuário (telas, avisos, erros, e-mails,
notificações e conteúdo padrão) nunca usa travessão: troque por
ponto, vírgula, dois-pontos ou "a" (em intervalos de datas). A
guarda `scripts/check-no-em-dash.py` roda no CI (#1059).
Comentário de código, documentação interna e conteúdo do próprio
usuário estão fora da regra.

## Git e commits (regras do João)

- Branch de trabalho: **`dev`**; PR `dev` → `master` para revisão
  dele. **Nunca mergeie na `master`** sem revisão do João.
- Commits **conventional em inglês**, um assunto por commit
  (`feat(scope):`, `fix(scope):`, `refactor:`, `docs:`, `test:`,
  `ci:`, `build:`, `chore:`).
- **Sem co-author/co-committer e sem atribuição de IA** em commit,
  PR ou código (nada de `Co-authored-by`, "generated by AI" etc.).
  Abra PR pela interface web logada como ele quando possível.
- Nunca commite segredo: credenciais só em env vars (Render/Netlify);
  `render.yaml` declara as chaves com `sync: false`.
- Branch mergeada não fica no repositório: a opção **Automatically
  delete head branches** está ativa nas Settings do GitHub e apaga a
  branch de origem após o merge do PR. Confira a exclusão ao fechar
  a entrega, não recrie nem mantenha branch já mergeada e preserve
  sempre `dev`, `master` e branches de PRs abertas.

## Code review obrigatório pós-feature

Toda feature/correção passa pelas skills
`.agents/skills/code-review/SKILL.md` e
`.agents/skills/clean-code/SKILL.md` **antes** de commit/push:
revisar o diff inteiro, corrigir os achados, rodar testes/build dos
dois lados afetados e reportar o resultado. Sem exceção para
"mudança pequena".

## Skills do projeto

Em `.agents/skills/<nome>/SKILL.md`, uma por fluxo. Leia a skill da
situação antes de improvisar — ninguém lê todas sempre, só as da
linha que a mudança toca (`code-review` e `clean-code` são a
exceção: obrigatórias em toda mudança de código, antes de
commit/push):

| Situação                                                      | Skill                                                |
| ------------------------------------------------------------- | ---------------------------------------------------- |
| Query, repository, entidade, endpoint de leitura              | `high-performance-persistence`                       |
| Loop, busca, ordenação, agrupamento, regex, lista longa       | `algorithmic-performance`                            |
| Endpoint novo, integração externa, polling/tempo real         | `network-performance` + `information-security`       |
| Auth, upload, dado de outro usuário, operação cara            | `information-security`                               |
| Coletar, exibir, compartilhar ou reter dado pessoal           | `privacy-lgpd`                                       |
| Feature/mudança de UI ou jornada, bug de tela/fluxo           | `visual-identity` + `playwright-e2e`                 |
| Revisão adversarial somente leitura de diff/PR                | `adversarial-review`                                 |
| Toda mudança de código (legibilidade/formatação)              | `clean-code` (obrigatória, junto da `code-review`)   |
| Criar módulo/classe/dependência ou mover código entre módulos | `architecture-standards` (ler antes de criar)        |
| Provedor externo novo, rodar testes, screenshots, deploy      | `add-provider`, `run-tests`, `screenshots`, `deploy` |
| Especificar/planejar feature nova (SDD)                       | `tlc-spec-driven`                                    |
| Implementar uma issue do backlog de ponta a ponta             | `implement-issue`                                    |
| Revisão de fechamento do backlog (rodada completa)            | `closing-review`                                     |

## Performance de persistência (obrigatório)

Antes de criar ou alterar query, repository, entidade ou endpoint
de leitura, siga `.agents/skills/high-performance-persistence/SKILL.md`:
leitura em projeção DTO, associação `LAZY` com fetch por query,
N+1 é bug, paginação keyset/`Slice` sem `COUNT` desnecessário,
`readOnly` em leitura, OSIV desligado e orçamento de queries por
endpoint (feed ≤3 — exceção registrada da #644: projeção +
galerias + comentário relevante embutido; comentários ≤2, quem reagiu 1, notificações 1,
portfólio ≤2, editor ≤2). Minimização de dados é regra, não
otimização: DTO só com o que o front consome, projeção só com
as colunas do DTO, entidade inteira nunca para ler poucos
campos nem para testar existência (regra 14 da skill de
persistência).

## O que não fazer

- Não mude comportamento externo/envs numa refatoração sem avisar.
- Não prometa na UI o que o back não entrega (ex.: e-mail de
  confirmação quando o provedor não entrega a qualquer destinatário).
- Não exponha senha/e-mail de usuário em DTO de leitura.
- Não adicione dependência pesada sem necessidade comprovada.
- Não force abstração onde não há variação real (ver
  "O que NÃO aplicar" em `docs/architecture.md`).
