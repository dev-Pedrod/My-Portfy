---
name: architecture-standards
description: Padrão de arquitetura do My-Portfy — ler antes de criar módulo, classe, dependência ou mover código entre módulos.
---

# Architecture standards (ler antes de criar módulo/classe/dependência)

Fonte vigente: `docs/architecture.md`. Esta skill é o roteiro de
decisão; em conflito, o documento de arquitetura vence e os dois
são corrigidos no mesmo PR.

## Mapa de módulos por capacidade

Backend (`myportfy-backend/src/main/java/com/myportfy/<modulo>/`),
um módulo por capacidade, nunca por camada técnica:

| Módulo | Capacidade |
|---|---|
| `account` | cadastro, perfil da conta, senha, confirmação, exclusão |
| `authentication` | login, JWT, refresh, cookie, filtros, rate limit de autenticação |
| `social` | seguir, bloquear, silenciar, atividade, sugestões |
| `portfolio` | templates, seções, personalização, página pública |
| `content` | posts, categorias, feed |
| `engagement` | reações, comentários, contadores, ranking |
| `notification` | sino, agrupamento, e-mail após 1h |
| `media` | upload e provedores de imagem |
| `email` | provedores de e-mail, templates, orçamento de envio |
| `moderation` | denúncias e ações de moderação |
| `search` | busca |
| `privacy` | retenção LGPD, expurgo, exportação/exclusão |
| `platform` | cache, observabilidade, configuração transversal |
| `shared` | kernel fino: entidade base, exceções de domínio, cursor, resposta de erro |

Capacidade nova entra no módulo dono do dado/regra; módulo novo só
quando a capacidade tem dono, ciclo de vida e fronteira próprios.

## Camadas

Dentro de cada módulo, dependência sempre para dentro:

- `api/controller/` — HTTP fino: valida entrada, chama caso de uso,
  traduz saída. Sem regra de negócio, sem repository.
- `api/request/` — payload de entrada (`*Request`), Bean Validation.
- `api/response/` — payload de saída (`*Response`) e mapper de saída.
  A divisão `controller/`/`request/`/`response/` vale sempre,
  independente do tamanho do módulo.
- `application/` — casos de uso como classe concreta (sem
  `Service`/`ServiceImpl`, sem interface de uma implementação só).
  Record de comando interno mora junto do caso de uso aqui.
- `domain/` — entidades, eventos e exceções do módulo. Sem Spring
  (exceção histórica quarentenada: `HttpStatus` nas exceções de
  `shared/domain`) e sem depender de `api`/`application`/
  `infrastructure`.
- `infrastructure/` — repositories, adapters e provedores externos.

Nada solto na raiz do módulo: todo arquivo mora numa camada.

## Fronteira entre módulos

- Módulo conversa com outro por API pública (caso de uso/projeção),
  por ID ou por evento de domínio — nunca apagando nem lendo a
  tabela do outro direto, nunca importando `infrastructure` alheia.
  Violações históricas estão na quarentena explícita de
  `ModularArchitectureTest`; violação nova reprova no CI.
- `shared` não importa módulo nenhum; `platform` é transversal e
  também não importa capacidade.
- Sem ciclo novo entre módulos (quarentena idem).
- Efeito colateral entre módulos: evento + listener, sem chamada
  direta que crie ciclo e sem `@Lazy` novo.

## Tamanho, nomes e sufixos

- Teto de arquivo: **250 linhas no backend, 300 no frontend**.
  Passou, extrai responsabilidade; exceção só declarada e
  justificada no PR.
- Sufixo tem significado fixo: `Controller` (HTTP), `Request`
  (entrada), `Response` (saída), `Repository` (persistência),
  `Event` (fato de domínio), `Provider` (provedor plug-and-play),
  `Properties` (configuração tipada). O sufixo `Dto` não entra em
  nome novo: entrada é `Request`, saída é `Response`.
- `Util`/`Utils`/`Helper`/`Manager` são proibidos como nome novo:
  nomeie pela responsabilidade real (ex.: `JwtTokenService`, não
  `JwtUtil`).

## Reutilização antes de criar

Antes de criar classe, método, record, componente ou query, busque
o que já existe (`grep` no módulo e nos vizinhos): reutilizar,
estender ou extrair de um lugar só vence duplicar. Duplicou na
terceira vez, extrai — e só abstrai onde há variação ou regra real.

## Pattern versus overengineering

Design pattern só com **variação real declarada no PR**: qual eixo
varia, quais implementações existem ou estão contratadas, e o que
custa sem o padrão. Provedor externo intercambiável = Strategy +
beans (imagem/e-mail). Sem variação, classe concreta direta.
Não aplicar como "limpeza": Clean Architecture completa com
cerimônia, Result/Either, Factory, CQRS, event sourcing, outbox,
MapStruct (detalhes em `docs/architecture.md`, "O que NÃO aplicar").

Clean architecture aqui é sem cerimônia: dependência para dentro,
fronteira por API pública/ID/projeção/evento, e nada além disso.

## Checklist do PR (quatro perguntas)

1. Reutilizou o que já existia?
2. Arquivo dentro do teto (250 back / 300 front) ou exceção
   justificada?
3. Padrão declarado com a variação real?
4. Fronteira de módulo respeitada?

## Saída

Reporte junto da `code-review`/`clean-code`: módulo e camada de
cada arquivo novo/movido, reutilização buscada, tetos conferidos e
fronteiras tocadas.
