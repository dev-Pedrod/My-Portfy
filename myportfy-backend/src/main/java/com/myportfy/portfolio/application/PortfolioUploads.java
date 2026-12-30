package com.myportfy.portfolio.application;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.media.application.ImageConversion;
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

    /**
     * Teto de largura da foto na origem (#1093): a foto de capa do
     * portfólio (e a foto de card/item, que usa este mesmo endpoint)
     * não tem exibição acima de 1600px, então o arquivo já nasce na
     * medida — mesmo modelo do avatar, sem derivada de entrega para
     * a capa.
     */
    private static final int PHOTO_MAX_WIDTH = 1600;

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
     * recortado. A largura é reduzida na origem ao teto de exibição
     * (#1093, {@link #PHOTO_MAX_WIDTH}). Retorna só a URL: quem persiste
     * no portfólio é o PUT /templates/me, então abandonar o editor não
     * troca a foto pública.
     */
    public String uploadPhoto(MultipartFile file) {
        requireAuthenticated();
        byte[] validated = ImageUploadValidation.validateImageUpload(file);
        String contentType = file.getContentType().toLowerCase(Locale.ROOT);
        String extension =
                switch (contentType) {
                    case "image/png" -> "png";
                    case "image/webp" -> "webp";
                    default -> "jpg";
                };
        byte[] bytes = ImageConversion.limitWidth(validated, extension, PHOTO_MAX_WIDTH);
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
        // Logo raster guardada também respeita o teto de 12 MP (#1106);
        // SVG é vetor, fora da redução.
        byte[] bytes = "svg".equals(logo.extension())
                ? logo.bytes()
                : ImageConversion.limitPixels(logo.bytes(), logo.extension());
        return imageStorageService
                .uploadFile(
                        new ByteArrayInputStream(bytes),
                        "LOGO-" + UUID.randomUUID() + "." + logo.extension(),
                        logo.contentType())
                .toString();
    }
}
