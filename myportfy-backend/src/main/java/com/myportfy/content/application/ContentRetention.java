package com.myportfy.content.application;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Porta de retenção do módulo content: imagem de post e favoritos só
 * são apagados aqui; o post fica com autoria anonimizada. Prazos são
 * do módulo privacy.
 */
@Service
public class ContentRetention {

    private final JdbcTemplate jdbc;

    public ContentRetention(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<String> postImageUrls(Long userId) {
        return jdbc.queryForList(
                "select imageurl from _post where user_id = ? and imageurl is not null", String.class, userId);
    }

    public void clearPostImagesForUser(Long userId) {
        jdbc.update("update _post set imageurl = null where user_id = ?", userId);
    }

    public void deleteFavoritesForUser(Long userId) {
        jdbc.update("delete from post_favorite where user_id = ?", userId);
    }
}
