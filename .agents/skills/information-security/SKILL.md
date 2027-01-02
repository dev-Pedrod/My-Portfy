---
name: information-security
description: Segurança da informação do My-Portfy antes e durante o código (ameaça, authn/authz, validação, segredos, abuso). Leia antes de criar endpoint, upload, integração ou fluxo de autenticação; complementa a adversarial-review, que revisa depois.
---

# Segurança da informação

Esta skill é preventiva (antes/durante o código). A
`adversarial-review` é a revisão somente leitura pós-código.
As issues #245–#255 do pentester são o histórico real do que já
foi explorável aqui: trate cada classe delas como regressão a
não repetir.

## Regras

1. **Ameaça antes do código.** Para feature nova, liste em uma
   linha: quem ataca, o que ganha, qual fronteira cruza. Sem
   isso, controle de segurança vira enfeite.
2. **Authn ≠ authz.** Autenticado não é autorizado: todo acesso
   a dado de outro usuário confere dono/papel no servidor, com o
   dono vindo da sessão (`CurrentUserProvider`), nunca de id no
   corpo/URL sem checagem — IDOR é o achado clássico. Endpoint
   novo declara público/autenticado/ADMIN explicitamente.
3. **Entrada validada, saída codificada.** Bean Validation +
   regra no service, limite de tamanho em tudo que o usuário
   manda (texto, arquivo, lista), allowlist em vez de blocklist.
   Saída escapada pelo framework; HTML do usuário nunca entra
   cru na página (XSS armazenado em post/comentário/portfólio).
4. **Upload é entrada hostil.** Tipo conferido pelo conteúdo,
   tamanho limitado, nome gerado pelo servidor, imagem
   reprocessada/comprimida antes de servir.
5. **Segredo fora do código e do log.** Só env var
   (`render.yaml` com `sync: false`), nunca em commit, DTO,
   mensagem de erro ou log. Vazou: rotaciona, não só apaga.
6. **Dependência é código seu.** Dependência nova só com
   necessidade comprovada, versão fixada e origem conhecida;
   atualização de segurança não espera feature. Nada de
   biblioteca abandonada em caminho de auth/cripto.
7. **Abuso tem teto.** Endpoint de escrita, cadastro, login,
   menção e e-mail têm rate limit/cota (Bucket4j já existe) e
   custo limitado por usuário/IP; operação cara sem teto é
   convite a esgotar o free tier e derrubar o serviço.
8. **Erro e log sem dado sensível.** Erro externo com código
   estável (`DomainException`), sem stack, SQL ou dado de outro
   usuário. Log sem senha, token, cookie ou e-mail completo;
   log é para diagnosticar, não é cópia do banco.
9. **Sessão e borda.** Cookie httpOnly, JWT com expiração curta
   e renovação controlada, CSRF/CORS restritos às origens reais
   e segredo de borda do proxy conforme `docs/edge-proxy.md`
   (origem direta não pode furar a Netlify).

## Checklist antes de commit

- [ ] Ameaça declarada: atacante, ganho, fronteira?
- [ ] Autorização por dono/papel no servidor, sem IDOR?
- [ ] Entrada validada com limite de tamanho; saída escapada?
- [ ] Nenhum segredo/dado sensível em diff, DTO, erro ou log?
- [ ] Rate limit/cota em escrita, login e operação cara?
- [ ] Dependência nova justificada e fixada?
