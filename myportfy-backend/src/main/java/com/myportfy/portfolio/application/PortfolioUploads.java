package com.myportfy.portfolio.application;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.media.application.ImageUploadValidation;
import com.myportfy.shared.domain.AuthorizationException;
import java.io.ByteArrayInputStream;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Upload de foto e logo do portfólio (retorna só a URL). */
@Service
public class PortfolioUploads {

    private final UserService userService;
    private final CurrentUserProvider currentUser;
    private final ImageStorageService imageStorageService;

    public PortfolioUploads(
            UserService userService, CurrentUserProvider currentUser, ImageStorageService imageStorageService) {
        this.userService = userService;
        this.currentUser = currentUser;
        this.imageStorageService = imageStorageService;
    }

    private void requireAuthenticated() {
        if (currentUser.principal() == null) {
            throw new AuthorizationException("Usuário não autenticado.");
        }
        userService.findById(currentUser.id());
    }

    /**
     * Upload da foto do portfólio: valida igual ao upload de imagem dos
     * posts (PNG/JPG/WebP, máx. 15MB, magic bytes), remove EXIF/XMP/texto
     * embutido na validação e sobe os bytes pelo provedor plug-and-play,
     * preservando a transparência de PNG
     * recortado. Retorna só a URL: quem persiste no portfólio é o PUT
     * /templates/me, então abandonar o editor não troca a foto pública.
     */
    public String uploadPhoto(MultipartFile file) {
        requireAuthenticated();
        byte[] bytes = ImageUploadValidation.validateImageUpload(file);
        String contentType = file.getContentType().toLowerCase(Locale.ROOT);
        String extension =
                switch (contentType) {
                    case "image/png" -> "png";
                    case "image/webp" -> "webp";
                    default -> "jpg";
                };
        return imageStorageService
                .uploadFile(
                        new ByteArrayInputStream(bytes),
                        "PORTFOLIO-" + UUID.randomUUID() + "." + extension,
                        contentType)
                .toString();
    }

    /**
     * Upload da logo em imagem: PNG/JPG/WebP com a validação dos posts
     * ou SVG sanitizado no servidor (sem script/referência externa),
     * hospedado pelo provedor plug-and-play. Retorna só a URL: quem
     * persiste é o PUT /templates/me, então abandonar o editor não
     * troca a logo pública; salvar invalida o cache do público.
     */
    public String uploadLogo(MultipartFile file) {
        requireAuthenticated();
        ImageUploadValidation.LogoUpload logo = ImageUploadValidation.validateLogoUpload(file);
        return imageStorageService
                .uploadFile(
                        new ByteArrayInputStream(logo.bytes()),
                        "LOGO-" + UUID.randomUUID() + "." + logo.extension(),
                        logo.contentType())
                .toString();
    }
}
