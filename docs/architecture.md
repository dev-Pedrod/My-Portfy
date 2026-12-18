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
