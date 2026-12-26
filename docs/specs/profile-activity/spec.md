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
