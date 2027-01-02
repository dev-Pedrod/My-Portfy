---
name: privacy-lgpd
description: Privacidade e LGPD na engenharia do My-Portfy (inventário, finalidade, minimização, retenção, direitos do titular, operadores). Leia antes de coletar, exibir, compartilhar ou reter dado pessoal. Guia de engenharia, não parecer jurídico.
---

# Privacidade e LGPD (engenharia)

Guia prático para decidir no código; não substitui parecer
jurídico. Dado pessoal aqui: nome, e-mail, foto, portfólio,
posts, comentários, reações, notificações e registros de acesso.

## Regras

1. **Inventário e finalidade primeiro.** Dado pessoal novo só
   entra com finalidade declarada (para que serve, onde aparece,
   quem vê). Sem finalidade, não coleta; finalidade nova para
   dado antigo é decisão nova, não reaproveitamento silencioso.
2. **Base legal nomeada.** Cada tratamento se apoia numa base
   (execução do serviço/contrato, consentimento, legítimo
   interesse etc.). Se ninguém sabe dizer qual, o dado não entra
   até saber.
3. **Minimização.** Colete o mínimo, exiba o mínimo: DTO de
   leitura nunca expõe e-mail/senha de outro usuário, perfil
   público mostra só o que o dono tornou público, e log não
   carrega dado pessoal sem necessidade (ver
   `information-security`).
4. **Consentimento é específico e revogável.** Quando a base é
   consentimento (ex.: comunicação opcional), ele é separado do
   cadastro, registrado e desligável sem perder o serviço
   essencial. Caixa pré-marcada não é consentimento.
5. **Retenção com prazo e descarte.** Conta excluída, post
   apagado e notificação velha têm destino definido: apagar ou
   anonimizar de verdade, incluindo cópias em cache e arquivos
   de imagem, não só esconder da tela. Backup expira em prazo
   conhecido.
6. **Direitos do titular funcionam no produto.** Acesso,
   correção, exportação e exclusão dos próprios dados têm caminho
   real na interface ou processo documentado — direito que só
   existe no texto não conta.
7. **Operadores são parte do tratamento.** Brevo (e-mail),
   Cloudinary (imagens), Neon (banco), Upstash (cache), Render e
   Netlify (hospedagem) recebem só o dado necessário à função
   deles; provedor novo entra no inventário antes de entrar no
   código, atrás da interface plug-and-play existente.
8. **Incidente tem plano antes de acontecer.** Vazamento ou
   acesso indevido: conter, preservar evidência, avaliar quais
   titulares foram afetados e comunicar conforme a LGPD/ANPD.
   Descobrir o plano durante o incidente é tarde demais.

## Checklist antes de commit

- [ ] Finalidade e base legal do dado novo declaradas?
- [ ] Coleta/exibição mínimas; DTO sem dado pessoal alheio?
- [ ] Consentimento específico, registrado e revogável?
- [ ] Retenção e descarte definidos (cache e arquivos inclusos)?
- [ ] Operador novo no inventário, recebendo só o necessário?
- [ ] Titular consegue acessar/corrigir/excluir o próprio dado?
