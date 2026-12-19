---
name: add-provider
description: Adicionar provedor de imagem ou e-mail plug-and-play ao My-Portfy.
---

# Adicionar provedor (imagem ou e-mail)

1. Leia `docs/architecture.md` e `docs/specs/providers.md`.
2. Crie uma classe `@Component` implementando `ImageStorageProvider`
   (`services/storage/`) ou `EmailProvider` (`services/email/`).
3. Prioridade na faixa espaçada (10/20/30; entre existentes: 15/25).
4. `isConfigured()` só true com credenciais presentes; declare as
   envs em `application.properties` (via record em
   `config/properties/`), `render.yaml` (`sync: false`) e README.
5. Imagem: `owns(url)` reconhece as próprias URLs; valide bytes com
   `ImageBytes`. E-mail: `canDeliverToAnyRecipient()` honesto
   (false para remetente de teste/não verificado); falha lança,
   nunca é engolida; segredo fora de log.
6. Teste do provedor (payload/assinatura/erro) sem rede real.
7. Nenhuma alteração no seletor/service/controller. Se precisou
   mexer neles, o desenho está errado — pare e revise.
8. Rode a skill `code-review` antes do commit.
