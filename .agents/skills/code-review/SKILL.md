---
name: code-review
description: Revisão obrigatória pós-feature do My-Portfy, antes de commit/push.
---

# Code review (obrigatório após toda feature/correção)

Rode **antes** de commit/push, sem exceção para mudança pequena.
Revise o diff inteiro (`git diff` + arquivos novos), corrija os
achados, rode testes/build e reporte o resultado no resumo final.

## Checklist

### Arquitetura
- [ ] Provedor externo novo entrou como classe plug-and-play
      (interface + prioridade), sem `if` de provedor em
      service/controller? (docs/architecture.md)
- [ ] Controller fino, regra no service, conversão só em `mappers/`?
- [ ] Injeção por construtor; config via `config/properties/`
      (sem `@Value` novo espalhado)?
- [ ] Interface de service só com operações reais (sem stub null)?
- [ ] Efeito colateral novo via evento/listener, sem ciclo entre
      services nem `@Lazy` novo?
- [ ] Spec em `docs/specs/` atualizada se o comportamento mudou?

### Segurança e auth
- [ ] Endpoint novo tem autorização correta (público/autenticado/
      ADMIN) e dono vindo da sessão, nunca do corpo?
- [ ] Nenhum segredo no diff (chave, senha, token, `.env`)?
- [ ] DTO de leitura não expõe senha/e-mail/dado sensível?
- [ ] Erro não vaza detalhe interno; código de erro estável
      (`DomainException`) quando o front precisa distinguir?

### Validação e comportamento
- [ ] Entrada validada (Bean Validation + regra no service)?
- [ ] Comportamento externo e envs inalterados — ou mudança
      declarada e aprovada?
- [ ] UI não promete o que o back não entrega (e-mail, upload)?
- [ ] Estados de loading/erro/vazio tratados no front?

### Identidade visual e UX
- [ ] Paleta/tipografia do projeto (menta/navy, Montserrat/Open
      Sans), pt-BR, sem tema dark genérico, sem feature fake?
- [ ] Acessibilidade básica: foco visível único, labels, contraste?

### Testes e build
- [ ] Teste novo/ajustado cobrindo a mudança (regra, provedor,
      mapper, erro)?
- [ ] Back: `./mvnw test` verde. Front: `npm test` + `npm run build`
      verdes (quando afetados).

### Git
- [ ] Commits conventional em inglês, um assunto por commit?
- [ ] Sem co-author/atribuição de IA em commit, PR ou código?
- [ ] Branch `dev`; nada mergeado na `master` sem o João?
- [ ] Após o merge, branch de origem excluída (auto-delete ativo
      nas Settings) e não recriada? `dev`/`master`/PRs abertas
      preservadas?

## Saída

Reporte: achados encontrados e corrigidos (ou "nenhum"), testes
rodados com resultado e commits gerados.
