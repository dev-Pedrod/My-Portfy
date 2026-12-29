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
 *
 * <p>Toda rota de primeiro segmento do front pertence a esta lista:
 * a varredura da #962 achou {@code forgot}, {@code test},
 * {@code reativar-conta} e {@code reset-password} fora dela — rota
 * nova fora da lista é dívida, porque o nome igual à rota é
 * registrável e sombreia o link legado {@code /:username}.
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
            "confirmar-email",
            "confirmar-novo-email",
            "confirmar-troca-email",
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
            "forgot",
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
            "reativar-conta",
            "reset-password",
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
            "test",
            "user",
            "users");

    private ReservedUsernames() {}

    public static boolean isReserved(String username) {
        return username != null && RESERVED.contains(username.trim().toLowerCase(Locale.ROOT));
    }
}
