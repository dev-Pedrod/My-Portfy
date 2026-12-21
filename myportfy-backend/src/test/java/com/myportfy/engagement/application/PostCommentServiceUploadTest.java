package com.myportfy.engagement.application;

import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.identity.domain.User;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.application.ConfirmedUser;
import com.myportfy.identity.application.MentionResolver;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.application.ContentQuotaProperties;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.time.Instant;
import java.util.Optional;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Upload de imagem de comentário: post inexistente é 404 antes de ler
 * os bytes e sem tocar no storage (nada de órfão), e a imagem que sobe
 * vai sem EXIF.
 */
class PostCommentServiceUploadTest {

    private PostRepository posts;
    private ConfirmedUser confirmedUser;
    private ImageStorageService storage;
    private PostCommentService service;

    @BeforeEach
    void setUp() {
        posts = mock(PostRepository.class);
        confirmedUser = mock(ConfirmedUser.class);
        User me = new User();
        me.setId(1L);
        when(confirmedUser.require()).thenReturn(me);
        storage = mock(ImageStorageService.class);
        service = new PostCommentService(
                posts,
                mock(PostCommentRepository.class),
                mock(CommentReactionRepository.class),
                confirmedUser,
                mock(CurrentUserProvider.class),
                mock(ApplicationEventPublisher.class),
                storage,
                mock(com.myportfy.media.application.ImageCleanupService.class),
                mock(DistributedCache.class),
                mock(EngagementQueryRepository.class),
                mock(MentionResolver.class),
                mock(ContentQuotaProperties.class),
                mock(com.myportfy.identity.application.BlockMuteService.class),
                mock(com.myportfy.identity.application.UserActivityService.class));
    }

    @Test
    void postInexistenteRetorna404SemTocarNoStorage() throws Exception {
        when(posts.findById(999L)).thenReturn(Optional.empty());
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.jpg", "image/jpeg", jpegWithExif());

        assertThatThrownBy(() -> service.uploadImage(999L, file))
                .isInstanceOf(InteractionException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.NOT_FOUND, "POST_NOT_FOUND");
        verifyNoInteractions(storage);
    }

    @Test
    void imagemSobeSemExifQuandoPostExiste() throws Exception {
        Post post = new Post();
        User author = new User();
        author.setId(2L);
        post.setAuthor(author);
        when(posts.findById(7L)).thenReturn(Optional.of(post));
        when(storage.uploadFile(any(InputStream.class), anyString(), anyString()))
                .thenReturn(URI.create("https://cdn.example/COMMENT-1.jpg"));
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.jpg", "image/jpeg", jpegWithExif());

        String url = service.uploadImage(7L, file);

        assertThat(url).isEqualTo("https://cdn.example/COMMENT-1.jpg");
        ArgumentCaptor<InputStream> captor = ArgumentCaptor.forClass(InputStream.class);
        verify(storage).uploadFile(captor.capture(), anyString(), anyString());
        String uploaded = new String(captor.getValue().readAllBytes(),
                StandardCharsets.ISO_8859_1);
        assertThat(uploaded).doesNotContain("Exif").doesNotContain("GPSLatitude");
        verify(posts, never()).save(any());
    }

    @Test
    void postOcultoDeTerceiroRetorna404SemTocarNoStorage()
            throws Exception {
        Post post = new Post();
        User author = new User();
        author.setId(2L);
        post.setAuthor(author);
        post.setHiddenAt(Instant.now());
        when(posts.findById(7L)).thenReturn(Optional.of(post));
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.jpg", "image/jpeg", jpegWithExif());

        assertThatThrownBy(() -> service.uploadImage(7L, file))
                .isInstanceOf(InteractionException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.NOT_FOUND, "POST_NOT_FOUND");
        verifyNoInteractions(storage);
    }

    private static byte[] jpegWithExif() throws Exception {
        BufferedImage image = new BufferedImage(6, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", jpeg);
        byte[] payload = "Exif\0\0GPSLatitude:-19.9167"
                .getBytes(StandardCharsets.US_ASCII);
        ByteArrayOutputStream dirty = new ByteArrayOutputStream();
        dirty.write(jpeg.toByteArray(), 0, 2);
        dirty.write(0xFF);
        dirty.write(0xE1);
        int length = payload.length + 2;
        dirty.write(length >> 8);
        dirty.write(length);
        dirty.write(payload, 0, payload.length);
        dirty.write(jpeg.toByteArray(), 2, jpeg.size() - 2);
        return dirty.toByteArray();
    }
}
