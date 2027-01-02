# Tasks — #363 — Varredura de conformidade do backend

- [x] account: UserService dividido em casos de uso
- [x] content: api alinhada, PostService e FeedQueryRepository divididos
- [x] engagement: payloads separados, PostCommentService dividido
- [x] portfolio: payloads separados, TemplateService dividido
- [x] moderation: payloads separados, repositório e serviço divididos
- [x] notification: api alinhada; ciclo engagement/notification removido da quarentena
- [x] search: SearchDtos quebrado em response records
- [x] social: consulta de atividade extraída do UserProfileRepository
- [x] media: ImageUtils vira ImageUploadValidation/ImageConversion; SvgSanitizer e Cloudinary divididos
- [x] email: EmailDto vira EmailResponse; entrega, digest e templates divididos
- [x] platform/shared: cache e sampling divididos; shared/api em controller/response; DtoDomain vira ResponseBase
- [x] fechamento: busca global de nomes proibidos, teto conferido, architecture.md atualizado
