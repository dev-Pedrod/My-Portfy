# Plan — #369 — Posts e interações no perfil

Back: `RECENT_POSTS` vira 1; `ActivityResponse` ganha `post` e
`comment`; `ProfileActivityRepository` junta `post_comments` do dono
na mesma query; `UserProfileRepository.postsByIds` carrega os posts
interagidos em 1 query de lote na mesma projeção do feed. Front:
prévia filtra FOLLOW, limita a 2, renderiza `PostComponent` e
`TopCommentPreview` a partir da interação.
