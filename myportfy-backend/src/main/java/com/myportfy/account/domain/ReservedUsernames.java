package com.myportfy.account.domain;

import java.util.Locale;
import java.util.Set;

/**
 * Nomes de usuário reservados do produto (#588): rotas e termos do
 * próprio site que não podem virar @ de uma conta — o perfil público
 * mora em {@code /{username}}, então um @feed ou @settings colidiria
 * com a navegação e abriria impersonação do produto.
 *
 * <p>Fonte única: o cadastro, a troca de username no perfil e o
 * endpoint de disponibilidade consultam esta mesma lista, para a
 * resposta de um nunca divergir da do outro.
 */
public final class ReservedUsernames {

    private static final Set<String> RESERVED = Set.of(
            "about",
            "account",
            "admin",
            "ajuda",
            "api",
            "busca",
            "configuracoes",
            "conta",
            "criar",
            "editar",
            "editor",
            "eu",
            "explorar",
            "explore",
            "favorites",
            "favoritos",
            "feed",
            "health",
            "help",
            "home",
            "inicio",
            "login",
            "logout",
            "me",
            "moderacao",
            "moderation",
            "new",
            "notifications",
            "notificacoes",
            "novo",
            "perfil",
            "post",
            "posts",
            "privacy",
            "privacidade",
            "profile",
            "salvos",
            "saved",
            "search",
            "settings",
            "signin",
            "signup",
            "sobre",
            "support",
            "suporte",
            "template",
            "templates",
            "termos",
            "terms",
            "user",
            "users");

    private ReservedUsernames() {}

    public static boolean isReserved(String username) {
        return username != null && RESERVED.contains(username.trim().toLowerCase(Locale.ROOT));
    }
}
