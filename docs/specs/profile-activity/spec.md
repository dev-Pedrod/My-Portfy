# Spec — #369 — Posts e interações no perfil

O perfil mostra só o post mais recente e o botão "Ver todos os
posts" (lista paginada). As interações da prévia são só em
publicações (reagiu/comentou; "começou a seguir" fica fora), só as 2
mais recentes, com "Ver todas as interações". O post interagido é
renderizado no componente normal de post e a API o manda junto da
interação, sem requisição por item. O nome do usuário nas interações
usa o `ProfileLink` reutilizável, em navy. Quando a interação é um
comentário, a prévia traz o comentário do dono do perfil — e a API
também o manda junto.

## Adendo #1062 — um item por post

A lista de interações agrupa por post na leitura: cada post aparece
uma única vez. O item é representado pela primeira ação do dono
naquele post (`type` e `createdAt` dela; a ordem da lista e o
cursor seguem esse horário) e, se o dono comentou no post, o item
traz o comentário mais recente dele ali, mesmo quando o item é de
reação. Desfazer a primeira ação promove a mais antiga restante;
desfazer tudo tira o post da lista. Seguir continua um item por
pessoa. A paginação conta posts, não ações. A gravação em
`user_activity` não muda (uma linha por ação) e o layout da tela
também não: só muda o que a API entrega.
