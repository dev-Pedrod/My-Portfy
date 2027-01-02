# Plan — #363 — Varredura de conformidade do backend

Um módulo por commit/branch empilhada (account, content, engagement,
portfolio, moderation, notification, search, social, media, email,
platform/shared). Serviços grandes viram casos de uso e componentes
por responsabilidade; payloads viram Request/Response explícitos;
a quarentena do ArchUnit só encolhe ou registra violação histórica
dividida, nunca cresce.
