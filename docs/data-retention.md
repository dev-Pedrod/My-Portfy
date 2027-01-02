# Retenção de dados (LGPD)

Guia de engenharia, não parecer jurídico. Matriz revisável: mudar
prazo aqui exige mudar a rotina correspondente no mesmo PR.

| Categoria | Finalidade | Base legal | Prazo | Destino |
|---|---|---|---|---|
| Conta ativa (nome, e-mail, foto, portfólio, posts, comentários, reações) | Prestar o serviço e exibir o que o dono tornou público | Execução do serviço | Enquanto a conta existir | Exclusão pelo titular desativa na hora |
| Conta excluída | Janela de reativação e integridade referencial | Execução do serviço / legítimo interesse | 30 dias após `disabled_at` | Anonimização (nome/e-mail/foto/nascimento/gênero/senha), remoção de portfólio, presets, sessões, relações, imagens (perfil, portfólio, posts e comentários) e reações (contadores recalculados); comentários viram lápide sem conteúdo e posts ficam com autoria anonimizada sem imagem; id preservado sem dado pessoal |
| Sessões (refresh token, só hash) | Autenticação | Execução do serviço | Expiração + 7 dias | Exclusão (`RefreshTokenCleanupJob`) |
| Token de confirmação/recuperação | Confirmar e-mail e recuperar acesso | Execução do serviço | 30 dias após expirar ou confirmar | Exclusão (`DataRetentionService`) |
| Notificações e atividades | Avisar interações e perfil público | Execução do serviço | 180 dias | Exclusão |
| Comentário apagado sem respostas | Manter fio de respostas íntegro | Legítimo interesse | 30 dias após apagar | Exclusão definitiva; com respostas, fica lápide sem conteúdo |
| Denúncias resolvidas (snapshot/detalhe) | Moderação e defesa de direitos | Legítimo interesse | 180 dias após revisão | Snapshot/detalhe anonimizados; caso/log sem conteúdo pessoal |
| Imagens (Cloudinary) | Foto, portfólio, posts e comentários | Execução do serviço | Enquanto referenciadas | Troca/exclusão remove do provedor se ninguém mais referenciar o asset |
| Cache (Upstash) | Performance de leitura pública | Legítimo interesse | TTL curto (minutos) | Expira sozinho; exclusão de conta invalida feed/portfólio |
| Visualização da página pública do portfólio (detalhe, `portfolio_view`) | Medir a audiência do portfólio público (base do ranking e do analytics futuros) | Legítimo interesse | ~60 dias | Consolida no agregado mensal e o detalhe é apagado pelo job diário (`DataRetentionService`); visitante anônimo guardado só como hash SHA-256 do cookie, valor cru nunca persistido |
| Visualização do portfólio (agregado mensal, `portfolio_view_monthly`) | Estatística histórica de audiência | Legítimo interesse | Permanente | Sem nenhum identificador (só portfólio, mês e total). O total é de **únicos pelo mês da primeira vista dentro da janela de retenção**: o detalhe é uma linha por (portfólio, visitante) com a data da primeira vista e a consolidação agrupa por esse mês — quem viu em janeiro e fevereiro conta só em janeiro; apagada a linha pela retenção, visita nova do mesmo visitante conta de novo, no mês dela. Some junto do portfólio (cascade) |
| Logs da aplicação | Diagnóstico e segurança | Legítimo interesse | Retenção do provedor de hospedagem/observabilidade | Sem senha, token ou e-mail completo no log |
| Backups do banco (Neon) | Recuperação de desastre | Legítimo interesse | Janela de restauração do plano contratado | Expiram na janela do provedor; dado anonimizado some ao fim dela |

## Operadores

Brevo (e-mail), Cloudinary (imagens), Neon (banco), Upstash
(cache), Render e Netlify (hospedagem) recebem só o dado
necessário à função deles. Provedor novo entra nesta matriz antes
de entrar no código.

## Direitos do titular

Acesso e correção pelo próprio perfil/configurações; exclusão
pela conta (desativa na hora, anonimiza em 30 dias). Exportação e
demais direitos: canal do titular a publicar com os termos de uso
antes da produção pública — pendência registrada, não fingir que
existe no produto hoje.

## Rotina

`DataRetentionJob` (módulo `privacy`) roda o expurgo diariamente,
orquestrando a porta de retenção de cada módulo dono do dado
(`retention.purge-delay-ms`), registrando só contagens, nunca o
dado eliminado. Refresh tokens e denúncias têm rotinas próprias
citadas na matriz.
