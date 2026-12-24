# Migrations de banco e deploy — regras permanentes

Spec curta e normativa: como as migrations do Flyway nascem, mergeiam e
entram no ar sem travar o deploy. Nasceu do incidente de 2026-12-24
(#680), resumido ao final.

## Regras

1. **O número é alocado quando a branch nasce, e a fila pode mergear
   fora da ordem numérica.** Uma migration maior pode entrar e ser
   aplicada antes de uma menor que ainda está na fila (a V47 foi
   aplicada em produção antes de a V45 existir na `dev`). Por isso
   `spring.flyway.out-of-order=true` é **permanente e intencional**:
   sem ele, a menor pendente reprova a validação e **nenhum** deploy
   sobe. Quem preenche uma lacuna antiga assume o dever extra da
   regra 2.

2. **Migration que preenche lacuna tem que ser aditiva e independente**
   das que já foram aplicadas depois dela: tabela nova, coluna nova,
   índice novo. Nada de depender de objeto que uma migration posterior
   criou, nem de alterar o que ela fez — a ordem de execução real é a
   numérica entre as pendentes, mas o banco já vive o estado final das
   posteriores.

3. **Migration publicada nunca é editada nem renomeada.** Depois que
   um arquivo mergeou (e pode ter sido aplicado em algum ambiente),
   mudar uma linha quebra o checksum e o Flyway trava todos os
   deploys seguintes. Errou? A correção é uma migration **nova** por
   cima, nunca a edição da antiga.

4. **Mudança de contrato é expandir → migrar → contrair.** Primeiro
   entra o passo compatível com o código velho e o novo (coluna nova
   anulável, tabela nova, backfill); a remoção do antigo só vai numa
   migration posterior, depois que o código novo está no ar e
   verificado. Nada de renomear/remover no mesmo passo em que o
   código passa a usar o novo.

5. **A migration replica a entidade inteira**, incluindo as colunas
   da base (`id`, `created_at`, `updated_at`, `disabled_at`) e os
   tipos exatos do Postgres (`timestamp(6)` etc.). O H2 dos testes
   não valida a migration — quem valida é o Postgres real da stack
   descartável do E2E, com `ddl-auto=validate`.

6. **Merge com migration só está entregue com o deploy verificado.**
   Mergeado não é sinônimo de no ar: conferir no painel do Render o
   deploy do merge como **Live**, ler as linhas do Flyway no log
   daquele deploy (as pendentes aplicadas, sem erro de validação) e
   sondar a feature no ambiente publicado. Deploy que falha **não
   avisa ninguém** — sem essa conferência, o back fica horas (ou
   dias) na versão antiga com o front novo por cima, e a feature
   quebra em silêncio. O passo a passo operacional mora na skill
   `deploy` (`.agents/skills/deploy`).

7. **Deploy travado se diagnostica pelo primeiro erro.** Quando uma
   sequência de deploys falha, a causa está no log do **primeiro**
   deploy que falhou; os seguintes só repetem o bloqueio que o
   primeiro criou. Ler os logs recentes primeiro é perda de tempo.

## O incidente de 2026-12-24 (#680)

- A V47 (`root_id` dos comentários) mergeou e foi aplicada pelo
  deploy do PR #649. A V45 (`post_image`, #559) e a V46 (gênero)
  mergearam depois.
- Com `out-of-order` desligado (padrão), o Flyway reprovou a
  validação — `Detected resolved migration not applied to database:
  45` — e a aplicação nem iniciava. Cinco deploys seguidos falharam
  ao longo de ~5 horas sem nenhum aviso; a API ficou no commit do
  PR #649 enquanto o front novo já pedia as rotas da galeria de
  fotos: o post salvava **sem as imagens**, com o aviso de que o
  envio tinha falhado.
- A correção foi a configuração da regra 1 (PR #685), sem tocar em
  nenhuma migration publicada (regra 3). A prevenção duradoura é
  esta spec mais a conferência da regra 6.
