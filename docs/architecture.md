# Arquitetura — monolito modular

O backend é um **monolito modular por bounded context**: um deploy só,
fronteiras claras entre módulos, preparando extração futura sem
reescrita. O roteiro de decisão para criar módulo, classe ou
dependência é a skill `.agents/skills/architecture-standards/SKILL.md`;
este documento é a fonte da arquitetura vigente.

## Mapa de módulos por capacidade

Mapa vigente; a migração de `identity`/`media`/`shared` para ele
foi concluída sem mudar comportamento.

| Módulo | Responsabilidade |
|---|---|
| `account` | cadastro, perfil da conta, senha, confirmação, exclusão |
| `authentication` | login, JWT, refresh, cookie, filtros, rate limit de autenticação |
| `social` | seguir, bloquear, silenciar, atividade, sugestões |
| `portfolio` | templates, seções, personalização, página pública |
| `content` | posts, categorias, feed |
| `engagement` | reações, comentários, contadores, ranking |
| `notification` | sino, agrupamento, e-mail após 1h |
| `media` | upload, validação, provedores de imagem |
| `email` | provedores de e-mail, templates, orçamento de envio |
| `moderation` | denúncias e ações de moderação |
| `search` | busca |
| `privacy` | retenção LGPD, expurgo, exportação/exclusão |
| `platform` | cache, observabilidade, configuração transversal |
| `shared` | kernel fino: entidade base, exceções de domínio, cursor, resposta de erro |

## Camadas e fronteiras

Cada módulo tem `api/` sempre dividida em `controller/` (HTTP fino),
`request/` (payload de entrada, `*Request`) e `response/` (payload de
saída, `*Response`, e mapper de saída), `application/` (casos de uso
como classe concreta, sem `Service`/`ServiceImpl` e sem interface de
uma implementação só; record de comando interno mora junto do caso de
uso), `domain/` (entidades e eventos) e `infrastructure/`
(repositories, adapters, provedores). Nada solto na raiz do módulo.
Dependência sempre para dentro: `domain` não depende das outras
camadas nem de Spring, `api` não depende de `infrastructure` nem de
repository.

Exceção declarada ao teto de 250 linhas: `platform/infrastructure/cache/DistributedCache.java`
(257 linhas) é a fachada coesa do cache (leitura/escrita com tracing e
métricas); evicção, diagnóstico e tracing vivem em classes próprias do
pacote.

Entre módulos, a conversa é por API pública (caso de uso/projeção),
por ID ou por evento de domínio — nunca importando `infrastructure`
alheia nem apagando dado de outro módulo direto. `shared` não importa
módulo nenhum e `platform` não importa capacidade. Sem ciclo novo
entre módulos. As fronteiras são garantidas por
`ModularArchitectureTest` (ArchUnit) no CI, com as violações
históricas listadas explicitamente na quarentena do teste: violação
nova reprova, quarentena só encolhe.

## Tamanho, nomes e pattern

- Teto de arquivo: 250 linhas no backend e 300 no frontend, com
  exceção declarada e justificada no PR.
- Sufixo com significado fixo (`Controller`, `Request`, `Response`,
  `Repository`, `Event`, `Provider`, `Properties`); o sufixo `Dto`
  não entra em nome novo. `Util`/`Utils`/`Helper`/`Manager` são
  proibidos como nome novo.
- Reutilização antes de criar classe, método, record, componente ou
  query: buscar o que já existe vence duplicar.
- Design pattern só com variação real declarada no PR (qual eixo
  varia e quais implementações existem); sem variação, classe
  concreta direta. Interface só onde há variação real: os provedores
  plug-and-play abaixo. Clean architecture sem cerimônia:
  dependência para dentro e fronteira por API pública, ID, projeção
  e evento — nada além disso (ver "O que NÃO aplicar").

## Cache distribuído (Redis)

Cache-aside opcional via `REDIS_URL` (`redis://` ou `rediss://`).
Sem a variável — ou com o Redis fora do ar — a aplicação lê direto do
banco e nada quebra (timeout curto, fallback em toda operação).
Só dado público/compartilhável entra no cache:

| Consulta | Chave | TTL | Invalidação |
|---|---|---|---|
| Portfólio público | `portfolio:public:{username}` | 10 min | salvar portfólio |
| Categorias | `content:categories` | 1 h | TTL (catálogo semeado por migration; escrita removida na #500) |
| Projeção de autor | `identity:author:{userId}` | 10 min | editar perfil/foto |

TTL com jitter de até 10% contra expiração em massa; contadores de
hit/miss/erro em `DistributedCache`. Feed de usuário logado nunca usa
esse cache (`reactedByMe` é personalizado).

## Provedores plug-and-play

Serviços externos intercambiáveis (armazenamento de imagens e envio de
e-mail) seguem o mesmo padrão: **Strategy + registro por beans do
Spring**. O domínio depende só da interface do serviço; cada provedor
é uma classe isolada que se anuncia com prioridade e sabe dizer se
está configurado. Adicionar um provedor novo é criar **uma classe** —
nenhum `if` novo, nenhuma alteração no seletor ou no domínio
(Open/Closed).

## Imagens

```
PostService / UserService
        │  injeta
        ▼
ImageStorageService             (seletor do módulo media)
        ▲
                               (ordena por
        │                        priority(), usa o 1º configurado)
        │  List<ImageStorageProvider>  ← Spring injeta todos os beans
        ├── CloudinaryImageStorageProvider   priority 10
        └── S3ImageStorageProvider           priority 20
```

- `ImageStorageProvider` (`media/infrastructure/storage/`): `name()`,
  `priority()`, `isConfigured()`, `owns(urlOrKey)`, `uploadFile(...)`,
  `deletePicture(...)`.
- Upload vai para o primeiro provedor configurado na ordem de
  prioridade (Cloudinary > S3). Sem nenhum configurado:
  `FileException` com código `IMAGE_STORAGE_NOT_CONFIGURED` — o
  post/perfil continua existindo sem imagem.
- Delete roteia por `owns(url)`: cada provedor reconhece as próprias
  URLs, então uma imagem antiga é apagada no provedor certo mesmo
  depois de trocar o provedor de upload. Chave legada sem URL é do
  S3 (provedor original) quando ele está configurado; sem dono
  reconhecido, tenta o provedor ativo. Delete é best-effort: nunca
  derruba o fluxo que chamou.
- Validação compartilhada (bytes, vazio, máx. 5MB) fica em
  `ImageBytes`, usada por todos os provedores.

### Adicionar um provedor de imagens

1. Crie `media/infrastructure/storage/<Nome>ImageStorageProvider.java` com
   `@Component` implementando `ImageStorageProvider`.
2. Escolha uma `priority()` na faixa espaçada (10, 20, 30...; um
   provedor entre Cloudinary e S3 usaria 15).
3. `isConfigured()` retorna true só com as credenciais/envs do
   provedor presentes; declare as envs em `application.properties`,
   `render.yaml` e no README.
4. `owns(url)` reconhece as URLs que o provedor gera (host/caminho).
5. Escreva o teste do provedor (payload/assinatura/erros) — o seletor
   já tem teste provando que um provedor novo entra sem alterá-lo.

## E-mail

```
EmailService                (domínio: tokens, templates, status;
        │                        só orquestra a entrega)
        │  List<EmailProvider>  ← Spring injeta todos os beans
        ├── BrevoEmailProvider    priority 10
        ├── ResendEmailProvider   priority 20
        └── SmtpEmailProvider     priority 30 (fallback final)
```

- `EmailProvider` (`email/infrastructure/`): `name()`, `priority()`,
  `isConfigured()`, `canDeliverToAnyRecipient()`,
  `send(EmailMessage)`.
- Entrega percorre a escada dos provedores configurados (Brevo >
  Resend > SMTP) com failover só em recusa por cota/limite e
  orçamento por provedor (#861; desenho em `docs/specs/providers.md`).
  Falha de envio é lançada e traduzida para `EmailException`
  pelo serviço — nunca engolida.
- `canDeliverToAnyRecipient()` é respondido pelo provedor que
  entregaria e alimenta o `emailConfirmationSent` honesto do
  cadastro: remetente de teste (só entrega ao dono da conta),
  remetente inválido ou SMTP sem usuário retornam false, e o site
  não promete o e-mail de confirmação.
- `EmailSenderAddress` faz o parse compartilhado de `EMAIL_FROM`
  (`"Nome <email>"` ou só e-mail) para os provedores de API.
- `SmtpEmailProvider.isConfigured()` reflete o host configurado
  (#901): sem `SPRING_MAIL_HOST`, o fallback final fica fora da
  escada e nem é tentado; quem diz se a entrega é confiável é
  `canDeliverToAnyRecipient()`.

### Adicionar um provedor de e-mail

1. Crie `email/infrastructure/<Nome>EmailProvider.java` com `@Component`
   implementando `EmailProvider`.
2. Escolha uma `priority()` na faixa espaçada (antes do Brevo: 5;
   entre Brevo e Resend: 15; antes do SMTP: 25).
3. `isConfigured()` true só com a credencial presente; declare a env
   em `application.properties`, `render.yaml` e no README.
4. `canDeliverToAnyRecipient()` false se o provedor, do jeito que
   está configurado, não entrega a usuários reais (domínio de teste,
   remetente não verificado etc.).
5. `send(...)` lança em caso de falha (sem segredos no log) e usa
   `EmailMessage.replyTo()` para o autor original de e-mails
   privados, quando o provedor só aceita remetente verificado.
6. Escreva o teste do provedor — a seleção já tem teste provando que
   um provedor novo entra sem alterar o `EmailService`.

## O que não virou provedor (de propósito)

- **Autenticação/JWT, banco, templates de portfólio, categorias**:
  não há implementações alternativas nem `if` de provedor; abstrair
  seria cerimônia sem ganho.
- **Formato de imagem** (`ImageUtils`): o `switch` por content-type é
  regra de processamento, não provedor externo.
- **Front-end**: não conhece provedor nenhum — fala só com a API
  (a compressão de imagem no browser continua igual).

## Backend: camadas e padrões (auditoria 2026-12-18)

Desenho atual — **Hexagonal pragmática**, não Clean Architecture
completa: as portas são as interfaces que já existiam onde há troca
real de implementação (provedores de imagem/e-mail = adapters), e o
restante segue o layering clássico do Spring, que é o que o projeto
já usava bem.

```
controllers (HTTP, validação de entrada, DTO)
    │  mappers/ (conversão explícita entidade ↔ DTO)
services (regras de negócio; interfaces só com operações reais)
    ├── domain/events + listeners (efeitos colaterais desacoplados)
    ├── media/infrastructure/storage|email/infrastructure (ports & adapters plug-and-play)
    └── repositories (Spring Data; Specification no feed)
config/properties (configuração tipada) · security (usuário atual)
```

Padrões aplicados e onde:

- **Ports & Adapters / Strategy**: `ImageStorageProvider` e
  `EmailProvider` (acima). É também a **Anti-Corruption Layer**:
  payloads/assinaturas de Cloudinary/Brevo/Resend/S3/SMTP não vazam
  para o domínio, que só conhece `EmailMessage`/URL pública.
- **Domain Events**: `UserRegisteredEvent` — cadastro publica o fato,
  `UserRegisteredEmailListener` envia a confirmação. Quebrou o ciclo
  UserService ↔ EmailService (antes resolvido com `@Lazy`).
- **Specification**: filtros combináveis do feed (`PostService`).
- **Builder**: DTO de erro (`Response.builder()`) e requests do SDK S3.
- **Injeção por construtor** em tudo (sem field injection): dependência
  explícita, `final`, testável sem reflexão.
- **Configuração tipada**: records `@ConfigurationProperties` em
  `config/properties/` no lugar de `@Value` espalhado. Envs inalteradas.
- **Exceções de domínio**: `DomainException` carrega status + código
  estável; um handler só traduz. Erro novo = subclasse nova.
- **Mappers explícitos** (`mappers/`): campo exposto na API é decisão
  visível; ModelMapper (reflexão) foi removido.
- **ISP**: interfaces de service só com operações reais. A antiga
  `IGenericService` forçava stubs retornando `null` — removida.
- **Usuário atual**: `authentication/application/CurrentUserProvider` é o único ponto
  que lê o `SecurityContextHolder` (fora o filtro JWT).
- **Transações explícitas** nos métodos de escrita; cadastro sem
  `@Transactional` de propósito (e-mail não desfaz a conta).

### O que NÃO aplicar (overengineering para este projeto)

- **Clean Architecture completa** (entities/use-cases/interfaces em
  módulos separados, domínio sem JPA/Spring): o domínio é CRUD com
  regras pontuais; separar em camadas puras custaria reescrever
  entidades/DTOs/repositories sem ganho proporcional. Se um dia
  houver regra de negócio complexa e independente de framework,
  revisitar por módulo, não no projeto inteiro.
- **Result/Either** no lugar de exceções: o fluxo já é exception-driven
  de ponta a ponta (handler global + códigos estáveis); misturar os
  dois estilos piora a consistência.
- **Factory** para media/infrastructure/: Spring já é o container;
  criação de objetos é trivial (`new` + mappers).
- **CQRS/Event Sourcing/Outbox**: sem necessidade de escala/auditoria
  que justifique; eventos de domínio síncronos bastam hoje. Se o
  e-mail virar crítico, o próximo passo é outbox, não CQRS.
- **MapStruct**: mappers manuais são poucos e explícitos; gerar código
  adicionaria build complexity sem ganho.
