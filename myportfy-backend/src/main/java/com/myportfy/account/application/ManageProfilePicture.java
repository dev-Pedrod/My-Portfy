package com.myportfy.account.application;

import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.awt.image.BufferedImage;
import java.net.URI;
import java.util.Objects;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Troca e remoção da foto de perfil, com limpeza da imagem anterior. */
@Service
@Slf4j
public class ManageProfilePicture {

    /** Avatar fixo de cadastros antigos; compartilhado, nunca apagado. */
    private static final String LEGACY_DEFAULT_PICTURE = "https://my-portfy.s3.amazonaws.com/People.svg";

    private final UserRepository userRepository;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final AuthorCacheEviction cacheEviction;

    public ManageProfilePicture(
            UserRepository userRepository,
            ImageStorageService imageStorageService,
            ImageCleanupService imageCleanup,
            AuthorCacheEviction cacheEviction) {
        this.userRepository = userRepository;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.cacheEviction = cacheEviction;
    }

    @Transactional(propagation = REQUIRED)
    public URI upload(BufferedImage jpgImage, String fileName, User user) {
        URI uri = imageStorageService.uploadFile(ImageConversion.getInputStream(jpgImage, "JPG"), fileName, "image");
        String previous = user.getProfilePictureURL();
        user.setProfilePictureURL(uri.toString());
        log.info("Profile picture added to user: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        if (!Objects.equals(previous, LEGACY_DEFAULT_PICTURE)) {
            imageCleanup.deleteIfUnreferenced(previous);
        }
        cacheEviction.evictAuthor(user);
        return uri;
    }

    @Transactional
    public void delete(User user) {
        String urlPicture = user.getProfilePictureURL();
        if (urlPicture == null) {
            log.error("User profile picture not found, user: {}", user.getUsername());
            throw new ObjectNotFoundException("Você não possui foto de perfil.");
        }
        user.setProfilePictureURL(null);
        log.info("Removing the user's profile picture: {}", user.getUsername());
        userRepository.saveAndFlush(user);
        if (!Objects.equals(urlPicture, LEGACY_DEFAULT_PICTURE)) {
            imageCleanup.deleteIfUnreferenced(urlPicture);
        }
        cacheEviction.evictAuthor(user);
    }
}
