package com.myportfy.authentication.application;

import com.myportfy.account.application.ManageProfilePicture;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.media.application.ImageMetadataStripper;
import com.myportfy.media.application.ImageUploadValidation;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Importa a foto do provedor no cadastro social, pela mesma
 * validação do upload de foto de perfil: baixa no backend (HTTPS,
 * sem redirect, teto de 5 MB e de pixels), confere o formato pelo
 * conteúdo, remove metadados e sobe pelo pipeline de imagem — a URL
 * guardada é sempre a interna. É sugestão inicial: qualquer falha é
 * ignorada (o cadastro nunca depende da foto) e login posterior não
 * sobrescreve foto que a pessoa já trocou.
 */
@Service
@Slf4j
public class ExternalProfilePictureImporter {

    private final ManageProfilePicture profilePicture;
    private final ExternalPictureUrlGuard urlGuard = new ExternalPictureUrlGuard();
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public ExternalProfilePictureImporter(ManageProfilePicture profilePicture) {
        this.profilePicture = profilePicture;
    }

    public void importPicture(ExternalProvider provider, User user, String pictureUrl) {
        if (pictureUrl == null || pictureUrl.isBlank()) {
            return;
        }
        if (!urlGuard.isAllowed(provider, pictureUrl)) {
            log.warn("External profile picture URL rejected for provider {}", provider);
            return;
        }
        try {
            BufferedImage image = download(pictureUrl);
            if (image == null) {
                return;
            }
            BufferedImage normalized = ImageConversion.resize(ImageConversion.cropSquare(image), 612);
            profilePicture.upload(normalized, "USER-" + user.getId(), user);
        } catch (Exception e) {
            // Foto é sugestão: falha de rede/formato nunca bloqueia o cadastro.
            log.warn("External profile picture import skipped for user {}", user.getId());
        }
    }

    private BufferedImage download(String pictureUrl) throws IOException, InterruptedException {
        URI uri = URI.create(pictureUrl);
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            return null;
        }
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();
        HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
        if (response.statusCode() != 200) {
            return null;
        }
        byte[] bytes = readCapped(response.body());
        if (bytes == null) {
            return null;
        }
        String contentType = sniffContentType(bytes);
        if (contentType == null) {
            return null;
        }
        return decodeWithinPixelLimit(ImageMetadataStripper.strip(bytes, contentType));
    }

    /** Lê o corpo até o teto do upload; acima dele, desiste da foto. */
    private static byte[] readCapped(InputStream body) throws IOException {
        try (body) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = body.read(buffer)) != -1) {
                out.write(buffer, 0, read);
                if (out.size() > ImageUploadValidation.MAX_IMAGE_SIZE_BYTES) {
                    return null;
                }
            }
            return out.toByteArray();
        }
    }

    /** Formato pelo conteúdo (magic bytes), como no upload. */
    private static String sniffContentType(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
            return "image/png";
        }
        if (b.length >= 12
                && b[0] == 0x52
                && b[1] == 0x49
                && b[2] == 0x46
                && b[3] == 0x46
                && b[8] == 0x57
                && b[9] == 0x45
                && b[10] == 0x42
                && b[11] == 0x50) {
            return "image/webp";
        }
        return null;
    }

    /** Confere as dimensões do cabeçalho antes de decodificar (teto de pixels do upload). */
    private static BufferedImage decodeWithinPixelLimit(byte[] bytes) throws IOException {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) {
                return null;
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                return null;
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input);
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                if (pixels > ImageUploadValidation.MAX_IMAGE_PIXELS) {
                    return null;
                }
                BufferedImage image = reader.read(0);
                if (image != null && image.getType() != BufferedImage.TYPE_INT_RGB) {
                    image = ImageConversion.pngToJpg(image);
                }
                return image;
            } finally {
                reader.dispose();
            }
        }
    }
}
