# Checklist My-Portfy por domínio

Use só as seções dos domínios que o diff toca. Stack: Java 21/Spring Boot 3,
React 19/TypeScript, PostgreSQL, cookie httpOnly, Flyway, provedores
plug-and-play de e-mail e imagem.

## Autorização e dono do recurso (OWASP A01)

- Dono sempre vem da sessão (`CurrentUserProvider`), nunca de ID no corpo
  ou na URL. Editar/apagar confere ownership no service, não só no front.
- Autor do post pode apagar comentário alheio no post dele — e só isso.
- Endpoint público (portfólio por username, feed) não vaza e-mail, dado de
  conta ou conteúdo oculto/soft-deleted.
- Reagir/comentar/postar exige e-mail confirmado; próprio post não notifica.
- Listagem filtra por dono/visibilidade na query, não depois em memória.

## Autenticação e sessão (OWASP A07, ASVS V6/V7)

- Cookie `myportfy_token` httpOnly, Secure, SameSite correto; logout limpa
  o cookie e retorna 204 sempre.
- JWT: segredo só de env, sem default literal; expiração e algoritmo fixos.
- Login inválido retorna 401 genérico, sem enumerar usuário/e-mail.
- Confirmação de e-mail e reset: token aleatório, expira, uso único,
  link montado com a base configurada, sem open redirect.
- Senha com hash forte; troca de senha exige a atual.

## Entrada, upload e injeção (OWASP A05)

- DTO validado com limites; nada de mass assignment de entidade JPA.
- JPQL/SQL sempre parametrizado; Specification dinâmica sem concatenar
  entrada; cursor de paginação tipado (nulo quebra no PostgreSQL).
- Upload de imagem: content-type + extensão + magic bytes + limite 5MB;
  GIF animado não é reencodado; URL salva é do provedor, nunca caminho
  montado com nome do usuário.
- URL externa vinda do usuário (foto, link de projeto) validada como
  http/https; sem SSRF para endereço interno.
- Front escapa saída; nada de `dangerouslySetInnerHTML` com dado do usuário.

## Dados e concorrência

- Migration Flyway nova é compatível com o banco em produção e com a
  versão anterior do código durante o deploy.
- Escrita composta em transação; contador desnormalizado atualizado de
  forma atômica; unique constraint onde a regra pede (ex.: uma reação por
  usuário/post/tipo).
- Soft delete respeitado em toda leitura, inclusive contadores.
- Consulta nova sem N+1; primeira página do feed e portfólio público são
  os caminhos quentes.

## Contrato de API e front

- Status e código de erro estáveis; front só desloga em 401, trata 403 de
  e-mail não confirmado sem derrubar a sessão.
- Erro de proxy/502 nunca aparece cru para o usuário.
- Ação otimista (reação, comentário) tem rollback e toast em falha.
- Loading original, estado vazio e erro presentes; sem overflow mobile;
  ícone de UI é react-icons, não emoji.

## Config, segredos e supply chain (OWASP A02/A03)

- Nenhuma chave, token ou senha em código, log, commit ou mensagem de erro.
- Config tipada por env; provedor novo entra pela interface plug-and-play,
  sem `if` de provedor no domínio.
- Dependência nova: necessária, mantida, versão fixada; nada de pacote
  com nome parecido com biblioteca conhecida.
- CI e Dockerfile sem segredo embutido e sem permissão além do necessário.

## Testes

- Caso feliz, borda, permissão negada e regressão do bug corrigido.
- Teste de segurança prova o caminho do atacante, não só o status.
- Suíte do back e do front verdes; build de produção OK.
