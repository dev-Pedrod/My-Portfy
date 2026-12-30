package com.myportfy.engagement.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.media.application.ImageMetadataStripper;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.social.application.BlockMuteService;
import java.io.ByteArrayInputStream;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Upload de imagem de comentário com validação de formato e tamanho. */
@Service
public class CommentImageUpload {

    private final PostRepository posts;
    private final ConfirmedUser confirmedUser;
    private final ImageStorageService imageStorage;
    private final BlockMuteService blockMutes;

    public CommentImageUpload(
            PostRepository posts,
            ConfirmedUser confirmedUser,
            ImageStorageService imageStorage,
            BlockMuteService blockMutes) {
        this.posts = posts;
        this.confirmedUser = confirmedUser;
        this.imageStorage = imageStorage;
        this.blockMutes = blockMutes;
    }

    public String uploadImage(Long postId, MultipartFile file) {
        User user = confirmedUser.require();
        // Post inexistente (ou oculto para terceiro): 404 antes de ler/
        // processar os bytes e de tocar no storage, para upload órfão não
        // consumir banda nem cota.
        var post = posts.findById(postId)
                .orElseThrow(() -> InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada..."));
        if (post.getHiddenAt() != null && !post.getAuthor().getId().equals(user.getId()))
            throw InteractionException.notFound("POST_NOT_FOUND", "Nenhuma postagem encontrada...");
        // Bloqueio bilateral também barra o upload: sem isso, usuário
        // bloqueado subia imagem órfã mirando post do bloqueador.
        blockMutes.requireInteractionAllowed(user.getId(), post.getAuthor().getId());
        if (file == null || file.isEmpty())
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Nenhuma imagem enviada.");
        if (file.getSize() > 5L * 1024 * 1024)
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "A imagem deve ter no máximo 5MB.");
        String contentType =
                file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!Set.of("image/jpeg", "image/png", "image/webp", "image/gif").contains(contentType))
            throw InteractionException.unprocessable(
                    "COMMENT_IMAGE_INVALID", "Formato não suportado. Use JPG, PNG, WebP ou GIF.");
        try {
            byte[] bytes = file.getBytes();
            if (!magicMatches(bytes, contentType))
                throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Arquivo não é uma imagem válida.");
            // Bytes crus sem EXIF/XMP (GIF animado não passa por conversão no
            // back e não carrega EXIF).
            byte[] clean = ImageMetadataStripper.strip(bytes, contentType);
            // Foto guardada nunca passa de 12 MP (#1106); GIF fica fora,
            // com a animação intacta.
            if (!"image/gif".equals(contentType)) {
                String format =
                        switch (contentType) {
                            case "image/png" -> "png";
                            case "image/webp" -> "webp";
                            default -> "jpg";
                        };
                clean = ImageConversion.limitPixels(clean, format);
            }
            return imageStorage
                    .uploadFile(new ByteArrayInputStream(clean), "COMMENT-" + UUID.randomUUID(), contentType)
                    .toString();
        } catch (InteractionException e) {
            throw e;
        } catch (Exception e) {
            throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID", "Não foi possível enviar a imagem.");
        }
    }

    private boolean magicMatches(byte[] b, String type) {
        if (b.length < 12) return false;
        return switch (type) {
            case "image/jpeg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8;
            case "image/png" -> (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
            case "image/gif" -> b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8';
            case "image/webp" -> b[0] == 'R'
                    && b[1] == 'I'
                    && b[2] == 'F'
                    && b[3] == 'F'
                    && b[8] == 'W'
                    && b[9] == 'E'
                    && b[10] == 'B'
                    && b[11] == 'P';
            default -> false;
        };
    }
}
