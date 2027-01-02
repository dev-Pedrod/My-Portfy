# Plan — #367 — Navbar em todo o app e busca sempre visível

`Navbar`: props viram opcionais (páginas sem sidebar usam defaults),
logo aponta `/feed`, busca sai da condição de login. `AuthLayout`
passa a renderizar a navbar completa; `SavedPage` e `ModerationPage`
incluem a navbar. `NotificationBell`: `FiBell` em cinza, sem borda
circular nem fundo.
