# Plan — #368 — Perfil do dono dentro do perfil público

Back: coluna `biography` em `_user` (V37), `UserMeUpdateRequest`
aceita username/e-mail/biografia com unicidade e a regra do e-mail
confirmado no serviço (`ProfileUpdateException`), `UserMeResponse`
expõe a biografia e o perfil público passa a ler `u.biography` no
lugar da headline do portfólio. Front: `PublicProfilePage` sem Voltar,
abas por `?aba=` para o dono, header sticky, `ProfilePage` e
`SettingsPage` com modo `embedded`, redirects em `routes/index.tsx`,
links do Dropdown e do cartão do feed atualizados.
