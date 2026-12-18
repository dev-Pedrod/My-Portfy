# Arquitetura — provedores plug-and-play

Serviços externos intercambiáveis (armazenamento de imagens e envio de
e-mail) seguem o mesmo padrão: **Strategy + registro por beans do
Spring**. O domínio depende só da interface do serviço; cada provedor
é uma classe isolada que se anuncia com prioridade e sabe dizer se
está configurado. Adicionar um provedor novo é criar **uma classe** —
nenhum `if` novo, nenhuma alteração no seletor ou no domínio
(Open/Closed).

## Imagens

```
PostServiceImpl / UserServiceImpl
        │  injeta
        ▼
IImageStorageService            (contrato do domínio)
        ▲
ImageStorageServiceImpl         (seletor @Primary: ordena por
        │                        priority(), usa o 1º configurado)
        │  List<ImageStorageProvider>  ← Spring injeta todos os beans
        ├── CloudinaryImageStorageProvider   priority 10
        └── S3ImageStorageProvider           priority 20
```

- `ImageStorageProvider` (`services/storage/`): `name()`,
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

1. Crie `services/storage/<Nome>ImageStorageProvider.java` com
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
EmailServiceImpl                (domínio: tokens, templates, status;
        │                        só orquestra a entrega)
        │  List<EmailProvider>  ← Spring injeta todos os beans
        ├── BrevoEmailProvider    priority 10
        ├── ResendEmailProvider   priority 20
        └── SmtpEmailProvider     priority 30 (fallback final)
```

- `EmailProvider` (`services/email/`): `name()`, `priority()`,
  `isConfigured()`, `canDeliverToAnyRecipient()`,
  `send(EmailMessage)`.
- Entrega vai para o primeiro provedor configurado (Brevo > Resend >
  SMTP). Falha de envio é lançada e traduzida para `EmailException`
  pelo serviço — nunca engolida.
- `canDeliverToAnyRecipient()` é respondido pelo provedor que
  entregaria e alimenta o `emailConfirmationSent` honesto do
  cadastro: remetente de teste (só entrega ao dono da conta),
  remetente inválido ou SMTP sem usuário retornam false, e o site
  não promete o e-mail de confirmação.
- `EmailSenderAddress` faz o parse compartilhado de `EMAIL_FROM`
  (`"Nome <email>"` ou só e-mail) para os provedores de API.
- `SmtpEmailProvider.isConfigured()` é sempre true de propósito: é o
  fallback final e a tentativa de envio acontece como antes; quem
  diz se a entrega é confiável é `canDeliverToAnyRecipient()`.

### Adicionar um provedor de e-mail

1. Crie `services/email/<Nome>EmailProvider.java` com `@Component`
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
   um provedor novo entra sem alterar o `EmailServiceImpl`.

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
    ├── services/storage|email (ports & adapters plug-and-play)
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
- **Specification**: filtros combináveis do feed (`PostServiceImpl`).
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
- **Usuário atual**: `security/CurrentUserProvider` é o único ponto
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
- **Factory** para services/entidades: Spring já é o container;
  criação de objetos é trivial (`new` + mappers).
- **CQRS/Event Sourcing/Outbox**: sem necessidade de escala/auditoria
  que justifique; eventos de domínio síncronos bastam hoje. Se o
  e-mail virar crítico, o próximo passo é outbox, não CQRS.
- **MapStruct**: mappers manuais são poucos e explícitos; gerar código
  adicionaria build complexity sem ganho.
