package com.myportfy.media.application;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Exclui do provedor a imagem anterior quando ela deixa de ser
 * referenciada (troca de foto/logo/post/comentário/portfólio).
 *
 * <p>Cuidados: só roda depois do commit que salvou a nova referência
 * (rollback mantém a antiga), confere em 1 query se algum registro
 * ainda aponta para a URL (compartilhada/preset/legada nunca apaga) e
 * falha de exclusão é best-effort — loga e não quebra a troca.
 */
@Service
@Slf4j
public class ImageCleanupService {

    // Referência por chave do asset (nome do arquivo sem extensão),
    // não só pela URL exata: URL mutada (outra transformação, versão,
    // query ou extensão) aponta para o mesmo asset no provedor, então
    // apagar pela variante destruiria a imagem ainda referenciada pela
    // URL canônica de outro usuário. LIKE com escape cobre as duas.
    private static final String REFERENCE_SQL =
            """
            select exists(select 1 from _user where profile_pictureurl like ? escape '\\')
                or exists(select 1 from _post where imageurl like ? escape '\\')
                or exists(select 1 from post_image where image_url like ? escape '\\')
                or exists(select 1 from post_comments where image_url like ? escape '\\')
                or exists(select 1 from _template
                          where photo_url like ? escape '\\'
                             or pf_logo_image_url like ? escape '\\')
                or exists(select 1 from _portfolio_section_items
                          where image_url like ? escape '\\')
                or exists(select 1 from _portfolio_preset
                          where payload like ? escape '\\')
            """;

    private final JdbcTemplate jdbc;
    private final ImageStorageService storage;

    public ImageCleanupService(JdbcTemplate jdbc, ImageStorageService storage) {
        this.jdbc = jdbc;
        this.storage = storage;
    }

    /** Agenda a limpeza das URLs removidas para depois do commit. */
    public void deleteIfUnreferenced(Collection<String> urls) {
        Set<String> candidates = new LinkedHashSet<>();
        if (urls != null) {
            for (String url : urls) {
                if (url != null && !url.isBlank()) {
                    candidates.add(url.trim());
                }
            }
        }
        if (candidates.isEmpty()) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    candidates.forEach(ImageCleanupService.this::deleteNow);
                }
            });
        } else {
            candidates.forEach(this::deleteNow);
        }
    }

    public void deleteIfUnreferenced(String url) {
        deleteIfUnreferenced(url == null ? null : java.util.List.of(url));
    }

    /** Chave do asset: último segmento do caminho, sem extensão/query. */
    static String assetKey(String url) {
        String value = url == null ? "" : url.trim();
        int query = value.indexOf('?');
        if (query >= 0) {
            value = value.substring(0, query);
        }
        int fragment = value.indexOf('#');
        if (fragment >= 0) {
            value = value.substring(0, fragment);
        }
        value = java.net.URLDecoder.decode(value, java.nio.charset.StandardCharsets.UTF_8);
        int slash = value.lastIndexOf('/');
        String last = slash >= 0 ? value.substring(slash + 1) : value;
        int dot = last.lastIndexOf('.');
        return dot > 0 ? last.substring(0, dot) : last;
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private void deleteNow(String url) {
        try {
            String pattern = "%" + escapeLike(assetKey(url)) + "%";
            Boolean referenced = jdbc.queryForObject(
                    REFERENCE_SQL,
                    Boolean.class,
                    pattern,
                    pattern,
                    pattern,
                    pattern,
                    pattern,
                    pattern,
                    pattern,
                    pattern);
            if (Boolean.TRUE.equals(referenced)) {
                log.debug("Imagem ainda referenciada, mantida no provedor: {}", url);
                return;
            }
            storage.deletePicture(url);
        } catch (Exception e) {
            // Limpeza posterior pode repetir; a troca já está salva.
            log.warn("Falha ao limpar imagem anterior {}: {}", url, e.getMessage());
        }
    }
}
