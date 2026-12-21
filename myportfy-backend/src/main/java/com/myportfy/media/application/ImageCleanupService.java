package com.myportfy.media.application;

import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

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

    private static final String REFERENCE_SQL = """
            select exists(select 1 from _user where profile_pictureurl = ?)
                or exists(select 1 from _post where imageurl = ?)
                or exists(select 1 from post_comments where image_url = ?)
                or exists(select 1 from _template
                          where photo_url = ? or pf_logo_image_url = ?)
                or exists(select 1 from _portfolio_section_items where image_url = ?)
                or exists(select 1 from _portfolio_preset where payload like '%' || ? || '%')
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
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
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

    private void deleteNow(String url) {
        try {
            Boolean referenced = jdbc.queryForObject(REFERENCE_SQL, Boolean.class,
                    url, url, url, url, url, url, url);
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
