# Spec — auth e e-mail

- Login por **username ou e-mail** (`POST /login`), access JWT curto
  (15 min) em cookie httpOnly `myportfy_token` (header de autorização
  também aceito). Credencial errada: 401 `INVALID_CREDENTIALS`,
  mensagem genérica, sem vazar o campo.
- Sessão longa por **refresh token rotativo** (30 dias): cookie
  httpOnly `myportfy_refresh` de caminho restrito aos endpoints de
  auth (`COOKIE_REFRESH_PATH`; `/api/auth` atrás do proxy), banco só
  com hash SHA-256, família por login/dispositivo. `POST
  /auth/refresh-token` rotaciona e emite access novo; exige header
  `X-Requested-With` (CSRF) e tem rate limit por IP. Reuso de token
  já substituído (fora da tolerância de 10s para corrida entre abas)
  revoga a família inteira. Front renova de forma transparente com
  fila única e repete a requisição original uma vez.
- Recusa do refresh é **diagnosticável** (#859): toda recusa registra
  o motivo em log estruturado (`RefreshRefusalReason`, contável):
  `COOKIE_MISSING` (sem o cookie), `TOKEN_UNKNOWN` (hash inexistente),
  `TOKEN_REVOKED`, `ACCOUNT_DISABLED`, `TOKEN_REUSED` (substituído
  fora da tolerância, com a família revogada), `TOKEN_EXPIRED` e
  `FAMILY_EXPIRED`. Precedência entre os dois prazos (#960): o teto
  da família é testado **antes** da expiração do token — como a
  emissão trunca todo `expiresAt` no `familyExpiresAt`, no fim
  natural da família o token está sempre expirado junto, e o motivo
  do fim da família é `FAMILY_EXPIRED` (com a limpeza de cookies das
  recusas definitivas); `TOKEN_EXPIRED` é só o token vencido com a
  família ainda viva. O log nunca traz valor de token, hash nem dado do
  usuário, e a resposta continua o 401 genérico `SESSION_EXPIRED` —
  o motivo é só do servidor. Token substituído **dentro** da
  tolerância não é recusa: emite o irmão na família, como sempre.
  Detalhe de implementação: a busca por hash faz join fetch no
  usuário sob a `@SQLRestriction` dele, que esconde o token de conta
  desativada — uma leitura nativa enxuta separa esse caso do hash
  inexistente, para o motivo não sair trocado.
- Resiliência à divergência de cookie entre superfícies (#859): a
  tolerância de 10s **não** aumentou (aceitar token substituído por
  mais tempo enfraqueceria a detecção de reuso). Quem ganhou
  resiliência foi o cliente: recusado (401), o refresh espera 500 ms
  e tenta **uma** segunda vez antes de encerrar a sessão local — a
  nova tentativa não reapresenta token, só relê o cookie atual do
  navegador, que outra superfície (aba, janela do app) pode ter
  acabado de rotacionar. Para o resgate ser real, a resposta de
  recusa **não limpa os cookies** quando a recusa é resgatável
  (#910): a limpeza é um `Set-Cookie` de expiração que o navegador
  aplica sobre o cookie vigente ao recebê-la — inclusive um mais
  novo que outra superfície tenha gravado — e a segunda tentativa
  nasceria sem credencial (`COOKIE_MISSING`). Só a recusa
  **definitiva para a família** limpa os cookies na resposta:
  `TOKEN_REUSED` (família revogada na hora), `FAMILY_EXPIRED`
  (teto absoluto) e `ACCOUNT_DISABLED` (conta que não renova). Nas
  resgatáveis (`COOKIE_MISSING`, `TOKEN_UNKNOWN`, `TOKEN_REVOKED`,
  `TOKEN_EXPIRED`) a resposta é o 401 puro, sem tocar nos cookies:
  expiração e revogação são por token, e um irmão mais novo da
  família pode estar válido. Logout segue limpando tudo na própria
  resposta, como sempre. Recusa nas duas tentativas encerra a sessão;
  erro de rede/5xx não repete nem desloga (cold start não derruba
  sessão), como já era. Limpeza
  periódica (a cada 6h) apaga refresh expirados, substituídos ou
  revogados há mais de 7 dias; substituído recente fica para a
  detecção de reuso e token ativo nunca é apagado.
- Sem sessão válida: **401 `SESSION_EXPIRED`** (logado sem permissão
  continua 403 `FORBIDDEN`). Se o refresh também falhar, o front
  limpa o estado, mostra "Sua sessão expirou" e volta ao login
  preservando a rota de retorno. Exceção (#1082): nos destinos de
  link de e-mail (`/confirmar-email/:token`,
  `/confirmar-troca-email/:token`, `/confirmar-novo-email/:token` e
  `/reativar-conta/confirmar`), a limpeza é silenciosa e a página
  fica — o token é a credencial, a chamada pública o consome em
  paralelo e a ida ao login escondia o desfecho (no retorno, o link
  reaberto já não valia mais).
- Logout idempotente: `POST /auth/logout` sempre 204, limpa os
  cookies e revoga a família do refresh. Troca/reset de senha revoga
  todas as sessões do usuário e incrementa `token_version`: access
  JWT já emitido (claim `tv` antiga) deixa de autenticar na hora,
  sem esperar os 15 min. Refresh tem teto absoluto da família
  (90 dias). Excluir a conta (`DELETE /users/{publicId}`) faz o mesmo na
  mesma transação (incrementa `token_version`, revoga os refresh —
  que não voltam — e invalida o cache público do
  autor/portfólio).
- Cadastro retorna `emailConfirmationSent`: `true` quando o envio
  foi despachado **e** o provedor entrega a qualquer destinatário.
  Desde a #1188 o envio é assíncrono: a resposta não espera o
  provedor, e a falha dele depois do despacho só aparece em log,
  sem derrubar o cadastro nem ser prometida na UI — se o e-mail
  não chegar, o usuário usa o reenvio.
- Confirmação/reset por token com expiração; o banco guarda só o
  hash SHA-256 do token (#1119), como no refresh token — o valor
  cru existe apenas no link do e-mail e a validação hasheia o
  token apresentado e compara hashes. Reenvio em
  `POST /auth/resend-confirmation` (204; 409 `EMAIL_ALREADY_CONFIRMED`
  se já confirmado) e visível no `/profile`. O fluxo de troca de
  senha por token foi removido (#496): sem chamador no front e sem
  tráfego, `POST /emails/send-password-change` e
  `PUT /users/update-password` não existem mais; a troca de senha do
  produto é a autenticada (`PUT /users/me/password`, item seguinte),
  e o valor `PASSWORD_UPDATE` do enum de propósito fica como legado
  para tokens antigos ainda gravados. A confirmação de conta consome o
  token e ativa o usuário na mesma transação: falha ao ativar faz
  rollback do consumo e o token continua utilizável. A
  reativação de conta desativada por e-mail, removida na #497 por
  falta de consumidor, foi **revivida na #763** com desenho novo
  (janela de 30 dias e expurgo ao fim dela): `POST
  /auth/reactivate` pede o link com resposta genérica
  anti-enumeração e `GET /users/reactivate-user` consome o token
  de propósito `ACCOUNT_REACTIVATION` — ver
  `docs/specs/account-reactivation.md`.
- Troca de senha confere a atual (422 `INVALID_CURRENT_PASSWORD`
  se errada — nunca 401, que o front lê como sessão expirada,
  #1072; 422 se inválida).
- Endpoints públicos que disparam e-mail (`POST
  /auth/forgot-password`) têm
  teto por e-mail+IP (3/h) e por IP (10/h), com resposta uniforme
  exista ou não a conta. Reenvio de confirmação: 3/h por usuário
  (429 acima). Envio de e-mail nunca é `GET` (mutação em GET é
  acionável cross-site com `SameSite=Lax`).
- Desafio anti-robô Cloudflare Turnstile (#880): verificação
  **sempre no servidor** (siteverify com a secret de env
  `TURNSTILE_SECRET_KEY`; o front lê a site key par de
  `VITE_TURNSTILE_SITE_KEY`), pela porta `CaptchaVerifier` do
  módulo de autenticação com o adaptador
  `CloudflareTurnstileVerifier` — provedor novo segue o padrão da
  casa (Strategy + `@Component` + env + teste), e erro de rede na
  verificação conta como token inválido (**falha fechado**).
  Campo novo opcional nos três pedidos: `turnstileToken`.
  - **Cadastro** (`POST /users`) e **recuperação**
    (`POST /auth/forgot-password`): obrigatórios sempre — sem
    token, **403 `CAPTCHA_REQUIRED`**; token recusado, **403
    `CAPTCHA_INVALID`**; a reprovação acontece antes de qualquer
    efeito (nenhuma conta nasce, nenhum e-mail sai) e o erro do
    desafio é igual para qualquer e-mail (não vaza existência de
    conta na recuperação). Na recuperação, um teto por IP roda
    **antes** da verificação (20/h, `RATE_LIMIT_FORGOT_PER_IP`):
    acima dele a resposta é a uniforme (200) e nada é verificado
    nem enviado (#902) — sem o teto, spam com token lixo gerava
    uma chamada ao siteverify por requisição, sem limite.
  - **Login** (`POST /login`): **progressivo**, degrau seguinte
    ao rate limit — após **3 falhas** de credencial do mesmo par
    identificador+IP numa janela de **15 minutos**, as tentativas
    seguintes exigem token válido (mesmos códigos 403) até um
    login bem-sucedido (que zera a contagem) ou a janela expirar.
    A contagem é efêmera por desenho: Caffeine em memória com TTL
    da janela e teto de chaves, no mesmo padrão do rate limiter
    da casa — **sem persistência em banco e sem migration**.
    Tentativa barrada pelo desafio não soma como falha (não
    chegou à credencial); bloqueio de taxa/conta também não.
  - **Sem as chaves no ambiente** (local sem configuração), o
    comportamento é provedor ausente = **desafio desligado**, com
    log na subida; ambientes reais (dev hospedado e produção)
    têm o par sempre configurado, com widgets separados por
    ambiente (isolamento dev×prod). Local/E2E usam as **chaves de
    teste oficiais** da Cloudflare (site key que sempre aprova +
    secret par, que só aceita o token dummy
    `XXXX.DUMMY.TOKEN.XXXX`); a secret que sempre reprova só
    existe como dublê nos testes do back, porque a stack E2E é
    uma só e compartilhada por todas as jornadas.
  - **Fonte única do estado (#905):** quem decide se o desafio
    está exigido é o servidor. `GET /auth/config` (público, como
    a disponibilidade de username) devolve só
    `{ "captchaRequired": boolean }` — a presença da secret,
    sem segredo nenhum na resposta. O front combina o estado do
    servidor com a site key local: servidor exigindo + site key
    → widget e trava pelo token; servidor sem exigência → sem
    widget e sem trava, mesmo com site key sobrando no ambiente;
    servidor exigindo + sem site key → **erro de configuração
    visível** no lugar do widget e envio travado, nunca um
    formulário que submete para um beco (o `CAPTCHA_REQUIRED`
    eterno do cadastro/recuperação, o widget que nunca aparece
    no login). Enquanto a configuração não respondeu, vale a
    site key — o comportamento anterior —, então o par
    consistente não muda em nenhum momento. E a **falha
    persistente da própria consulta** (depois das tentativas do
    react-query, sem resposta em cache) é um estado próprio
    (#961): **erro de carregamento visível** no lugar do widget
    — texto de falha de carregamento, não de dessincronia — e
    envio travado nos três formulários, com botão de tentar de
    novo que reconsulta a configuração; quando a consulta volta,
    o estado normal retorna sem recarregar a página. Resposta já
    em cache continua valendo: só a falha sem resposta nenhuma
    trava o formulário.
  - **Front**: componente único do widget (script carregado uma
    vez, modo gerenciado, tema acompanhando o modo de aparência
    resolvido do app — nunca o `auto` da Cloudflare; trocar o
    tema remove o widget, descarta o token e renderiza de novo
    no tema novo, #909) nos três formulários.
    Cadastro (na etapa final do assistente, a do envio) e
    recuperação mostram o widget desde a abertura e o botão de
    enviar só libera com o token; login nasce sem widget e o
    exibe inline ao receber `CAPTCHA_REQUIRED`, com a frase
    "Confirme que você não é um robô para continuar.". Token é de
    uso único: expiração reseta o widget sozinho, e resposta
    `CAPTCHA_INVALID` (ou tentativa que consumiu o token) reseta
    para um novo antes da próxima tentativa. Erro do desafio é
    sempre inline no formulário — nada de toast genérico nem
    popup nativo; falha ao carregar o script da Cloudflare vira
    erro inline sem travar os demais fluxos.
- Rate limit geral em memória (Bucket4j + Caffeine com teto de
  chaves, sem custo de Redis por requisição; vale por instância),
  aplicado antes do hash de senha, com 429 `TOO_MANY_REQUESTS` +
  `Retry-After` no excedente. Limites calibráveis por env
  (`RATE_LIMIT_*`): login 5/min por identificador+IP e 20/min por
  IP; cadastro 5/h por IP, reset de senha 20/h por IP e
  recuperação de senha 20/h por IP antes do captcha (#902) (rotas
  sensíveis avaliadas antes dos limites genéricos, com ou sem JWT,
  para autenticação não trocar o teto estrito pelo de escrita); leitura
  anônima 120/min por IP; escrita anônima 30/min por IP; escrita
  autenticada 60/min por conta, criação de conteúdo
  (post/comentário/reação) 20/min por conta e upload de imagem
  (comentário, post, foto do portfólio/perfil e logo, bucket único
  por conta) 10/min por conta. Refresh segue com
  30/min por IP. Senha de login acima de 72 caracteres (teto do
  BCrypt; cadastro aceita até 32) é 401 genérico sem hash.
- IP do cliente: a cadeia `X-Forwarded-For` só é aceita descartando
  os saltos dos proxies confiáveis (`RATE_LIMIT_TRUSTED_PROXIES`,
  padrão 2 = proxy `/api` da Netlify + balanceador do Render);
  variar o trecho inventado pelo cliente não escapa do limite,
  entrada inválida invalida o header e IPv6 é agrupado por /64.
  Acesso direto ao Render, pulando a Netlify, encurtaria a cadeia:
  com `EDGE_PROXY_SECRET` configurado, o backend rejeita tráfego
  sem a assinatura de borda da Netlify (`x-nf-sign`, signed proxy;
  `403 EDGE_PROXY_REQUIRED`), exceto o health check. Sem o
  segredo, a validação fica desligada (rollout seguro). Ativação
  em `docs/edge-proxy.md`.
- Links de confirmação de e-mail vão pelo domínio público do
  front, nunca pela URL direta da origem no Render. Desde a
  #1057 o link de confirmação de conta aponta para a **página**
  do front (`FRONT_BASE_URL` + `/confirmar-email/<token>`), que
  chama o endpoint por baixo — não mais para a resposta crua da
  API; os links da troca seguem o mesmo padrão
  (`/confirmar-troca-email/<token>` e
  `/confirmar-novo-email/<token>`).
- Casca visual dos e-mails (#1058): todos os e-mails (conta e
  resumo de notificações) usam o `EmailHtmlTemplate` com a cara do
  site: cartão branco de até 600px sobre fundo `#EEF3F1`, logo em
  PNG hospedada no front (`/email/logo.png`, porque cliente de
  e-mail não renderiza SVG), linha verde-menta, título em
  Montserrat, botão de ação verde-menta com o link puro de reserva
  abaixo e rodapé claro igual ao do site (marca M em
  `/email/logo-m.png` + © à esquerda, Termos · Privacidade à
  direita), com a linha miúda fora do cartão explicando o motivo
  do envio. Textos sem travessão e com a acentuação corrigida; a
  parte `text/plain` do envio não muda.
- Bulkhead de hashes: no máximo `RATE_LIMIT_HASH_PERMITS` (padrão
  4) BCrypt simultâneos entre login, cadastro e troca/reset de
  senha; excedente recebe 503 `SERVICE_BUSY` + `Retry-After` na
  hora, sem enfileirar, para rajada de login não derrubar as rotas
  baratas.
- Validação de cadastro espelhada front/back (username, e-mail,
  nome, senha, confirmação), erros inline + 422 do servidor.
- Disponibilidade de username (#588):
  `GET /users/username-availability?username=` é público e devolve
  só `{username, available}` — formato inválido, nome reservado e
  nome ocupado são a mesma resposta (`false`), com rate limit
  próprio de 30/min por IP. A lista de reservados do produto vive
  em `ReservedUsernames` (fonte única do cadastro, da troca de
  username no perfil e deste endpoint). **Nunca** haverá o
  equivalente para e-mail: e-mail é dado privado e o endpoint
  viraria descoberta de contas. No front, a consulta é com debounce
  e a falha de rede não trava o cadastro — a conferência que vale
  é a do envio. Toda rota de primeiro segmento do front pertence à
  lista (e ao espelho `reserved-usernames.ts` do front, que só
  acrescenta os prefixos `p` e `u` das rotas com nome): a varredura
  da #962 achou `forgot`, `test`, `reativar-conta` e
  `reset-password` fora dela e os incluiu — rota nova fora da
  lista é dívida, porque o nome igual à rota é registrável e
  sombreia o link legado `/:username`.
- Troca de username no perfil (#959): o `PUT /users/me` valida pelo
  `NameValidator` só o username **alterado** — a mesma régua do
  cadastro e da disponibilidade (regex estrita, 3 a 16), com a
  mesma recusa de formato (422). O username **inalterado** não é
  revalidado: o front sempre o envia no payload, e conta legada
  fora da régua atual (ex.: 2 caracteres, criada pelo login social)
  edita nome, bio e foto sem ser obrigada a renomear. Reservado ou
  ocupado na troca continua 409 `USERNAME_TAKEN`. A comparação
  "alterado × inalterado" é feita sobre o valor **aparado** — o
  mesmo da validação e da unicidade (#984): reenviar o próprio
  username com espaços nas pontas é inalterado e salva sem 409;
  o de outra conta, com ou sem espaços, continua 409.
- Nome completo no perfil (#983): o mesmo vale para o nome — o
  `PUT /users/me` valida pelo `NameValidator` só o nome
  **alterado** (2 a 55, letras e espaços), com recusa 422
  `NAME_INVALID`; o nome **inalterado** não é revalidado, no back
  (sem constraint de formato no DTO) e no front (a validação local
  só roda com o nome mexido). Conta legada com nome fora da régua
  (gravado cru pelo login social antes da #983) edita bio e foto
  sem ser obrigada a renomear; renomear é o caminho de corrigir o
  nome, e a troca já cai na régua.
- Troca de e-mail (#1057, substitui a régua da #997): o e-mail
  **não muda mais pelo `PUT /users/me`** — o campo saiu do DTO e
  um cliente antigo que o envia tem o campo ignorado. A troca é o
  fluxo pendente de `docs/specs/email-change/spec.md`:
  `POST /users/me/email-change` (senha atual + e-mail novo) grava
  `users.pending_email` (V65) e nada muda até concluir pelos
  links — sem confirmação, o link vai ao e-mail novo e
  troca+confirma de uma vez; com confirmação (Modelo B), o link
  no e-mail atual libera e o link no novo confirma. E-mail novo
  em uso é 409 `EMAIL_TAKEN` ("Este e-mail já está em uso."),
  igual ao atual 422 `EMAIL_SAME_AS_CURRENT`, formato pela mesma
  régua do cadastro (`EmailValidator`, 422 `EMAIL_INVALID`).
- Leitura sem confirmação (#1057, revoga a parte da #600): conta
  logada sem e-mail confirmado **lê tudo** (feed, perfis, post,
  buscas, notificações) — o filtro que barrava a leitura saiu.
  A **escrita** segue exigindo confirmação (403
  `EMAIL_NOT_CONFIRMED`): postar, comentar, reagir, seguir,
  salvar, denunciar, foto de perfil e edição de perfil; a exceção
  é a própria troca de e-mail. A #1120 fechou as escritas que
  escapavam da régua: editar e apagar post, remover a imagem
  legada do post e o portfólio inteiro (salvar o conteúdo,
  uploads de foto e logo, criar e apagar presets). No front, o estado bloqueante da
  #1052 virou um aviso amigável por cima do conteúdo (destino do
  link, dica de spam, Reenviar e-mail e Trocar e-mail).
- Cadastro em etapas no front (#586): 3 etapas nomeadas (Sobre
  você / Sua conta / Sua senha) com cartão de perfil ao vivo,
  validação por etapa reaproveitando `shared/lib/validation` e o
  mesmo `POST /users` de sempre no fim — o back não muda. Etapa 1
  traz os sociais no topo (atalho opcional), chips de gênero com o
  texto livre da #589 e nascimento segmentado DD/MM/AAAA opcional;
  etapa 2 usa a disponibilidade da #588 e mostra a prévia do
  endereço do portfólio; etapa 3 resume os dados e traz a senha
  animada (barra de 4 segmentos por requisito da #587). Sucesso
  mostra a tela de confetes nas cores da casa e segue o fluxo de
  login de sempre. No celular a coluna de boas-vindas some e as
  abas Entrar/Cadastrar ficam sempre visíveis.
- Páginas amigáveis (#1054): a etapa de sucesso do cadastro
  mostra a ilustração do envelope (`email.svg`/`email-dark.svg`,
  via `useThemedArt`) acima do título, **sem** as abas
  Entrar/Cadastrar, com o texto "Bem-vindo, {primeiro nome}. Sua
  conta já está pronta para usar." (sem marca e sem logo na
  frase) e os confetes nascendo dentro da caixa (sem corte pelo
  `overflow`). O toast "Enviamos um e-mail de confirmação para
  você" fica 8s na tela: `showToast` aceita um terceiro
  parâmetro opcional de duração, sem mudar os demais
  chamadores. Erro de carregamento do feed e do perfil público
  usa o componente compartilhado `shared/ui/ErrorState`
  (ilustração unDraw "Server down" nos dois temas, mensagem e
  "Tentar novamente" ligado no `refetch` da query).
- Páginas de retorno de link de e-mail (#1101): o `TokenLanding`
  (confirmar conta, liberar troca e confirmar novo e-mail) mostra
  a ilustração do e-mail também dentro do cartão no celular
  (≤820px; no computador ela fica na coluna de boas-vindas, que
  acompanha o estado: "Quase lá" / "Tudo certo!" / "Não deu
  certo"). A ação principal é o botão primário (menta, largura
  cheia, texto `onMint` com especificidade acima da regra de
  links do `ReactivateContainer`); no erro, o destino principal
  vira o botão e "Voltar para entrar" é link de texto na cor do
  texto da página. Textos de uma linha: sucesso "Sua conta está
  pronta para usar." / "Enviamos a confirmação para o e-mail
  novo." / "Seu login já usa o e-mail novo."; erro das três "O
  link expirou ou já foi usado." O `Split` do `AuthLayout` tem
  respiro de 2,4rem acima do cartão também no celular (todas as
  telas de auth).
- E-mail sai pelo provedor plug-and-play (ver providers.md);
  remetente de teste (onboarding@resend.dev) só entrega ao dono da
  conta — produção usa Brevo com sender verificado.
- Nenhum e-mail é persistido (#750, 2026-12-25): a tabela `_email`
  e a superfície de leitura `GET /emails`/`GET /emails/{id}` foram
  removidas (migration V51); o envio monta os valores em memória e
  entrega pelo provedor, sem gravar registro do e-mail.
