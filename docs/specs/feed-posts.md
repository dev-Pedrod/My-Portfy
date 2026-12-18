# Spec — feed e posts

- `GET /posts` paginado, filtros combináveis: `search`/`q` (título,
  conteúdo, descrição), `categoryId`, `category` (nome exato).
  Sem filtro, listagem simples (Specification dinâmica — não voltar
  à JPQL fixa com parâmetros nulos, que quebrava no PostgreSQL).
- Categorias semeadas (Flyway V3): Geral, Tecnologia, Design,
  Carreira, Projetos, Comunidade. Post sem categoria válida cai em
  "Geral"; IDs inválidos são ignorados; edição sem categoria válida
  mantém as atuais. Modal tem seletor de categoria (chips).
- Publicar exige e-mail confirmado: sem confirmar, 403 com
  `code: EMAIL_NOT_CONFIRMED`, sessão continua válida, front oferece
  reenvio. Nunca deslogar por isso.
- `POST /posts` retorna 201 com o **id no corpo** e `Location`;
  imagem vai depois em `POST /posts/upload-image/{id}`. Se a imagem
  falhar, o post permanece sem imagem e o front avisa.
- Imagem: compressão no browser (máx. 1600px, WebP q0.82) antes do
  upload; provedor plug-and-play (ver providers.md).
- Só o autor (ou ADMIN) edita/deleta o próprio post/imagem.
