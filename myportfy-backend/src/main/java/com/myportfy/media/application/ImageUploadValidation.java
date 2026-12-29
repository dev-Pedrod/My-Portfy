package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.io.IOException;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.apache.commons.io.FilenameUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

public final class ImageUploadValidation {

    private ImageUploadValidation() {}

    /** Limite de upload (alinhado ao spring.servlet.multipart.max-file-size). */
    public static final long MAX_IMAGE_SIZE_BYTES = 15L * 1024 * 1024;

    /**
     * Teto de pixels do cabeçalho (50 MP): só barra dimensão absurda
     * e bomba de descompressão (arquivo pequeno alegando dimensão
     * gigante, que viraria gigabytes de raster ou minutos de CPU na
     * decodificação). Foto de câmera real, até ~50 MP, passa: quem
     * limita o que é processado e guardado é a conversão, que reduz
     * ao teto de 12 MP da {@link ImageConversion} (#1106). As
     * dimensões são lidas do cabeçalho, antes de qualquer
     * decodificação.
     */
    public static final long MAX_IMAGE_PIXELS = 50_000_000L;

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of("image/png", "image/jpeg", "image/webp");

    private static final Map<String, String> EXTENSION_TO_CONTENT_TYPE = Map.of(
            "png", "image/png",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "webp", "image/webp");

    /**
     * Valida o upload antes de qualquer processamento: presença, tamanho,
     * content-type, extensão e magic bytes precisam concordar entre si.
     * Retorna os bytes já sem metadados EXIF/XMP/texto embutido, para
     * reuso na decodificação ou envio direto ao storage.
     */
    public static byte[] validateImageUpload(MultipartFile uploadedFile) {
        if (uploadedFile == null || uploadedFile.isEmpty()) {
            throw new FileException("Nenhum arquivo de imagem foi enviado.");
        }
        if (uploadedFile.getSize() > MAX_IMAGE_SIZE_BYTES) {
            throw new FileException("A imagem deve ter no máximo 15MB.");
        }

        String contentType = uploadedFile.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new FileException("Somente imagens PNG, JPG e WebP são permitidas.");
        }

        String filename = uploadedFile.getOriginalFilename();
        String ext =
                filename == null ? "" : FilenameUtils.getExtension(filename).toLowerCase(Locale.ROOT);
        String expectedContentType = EXTENSION_TO_CONTENT_TYPE.get(ext);
        if (expectedContentType == null || !expectedContentType.equals(contentType.toLowerCase(Locale.ROOT))) {
            throw new FileException("A extensão do arquivo não corresponde a uma imagem PNG, JPG ou WebP.");
        }

        final byte[] bytes;
        try {
            bytes = uploadedFile.getBytes();
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo.");
        }
        if (!hasExpectedMagicBytes(bytes, expectedContentType)) {
            throw new FileException("O conteúdo do arquivo não corresponde ao formato de imagem informado.");
        }
        assertPixelLimit(bytes, expectedContentType);
        // Sem EXIF/XMP/texto embutido para o storage (GPS, câmera):
        // foto do portfólio, logo raster e as entradas reencodadas de
        // post/perfil passam por aqui.
        return ImageMetadataStripper.strip(bytes, expectedContentType);
    }

    /** Upload de imagem da galeria do post já validado (#559). */
    public record PostImageUpload(byte[] bytes, String contentType, String extension) {}

    /** Teto do GIF de post (#559): o mesmo das imagens de comentário. */
    public static final long MAX_GIF_SIZE_BYTES = 5L * 1024 * 1024;

    /** Maior lado permitido do GIF de post (#559), como nos comentários. */
    public static final long MAX_GIF_DIMENSION = 1600L;

    /**
     * Valida o upload de uma imagem da galeria do post (#559). PNG,
     * JPG e WebP seguem o fluxo das demais imagens (arquivo original
     * validado, sem metadados). GIF é aceito guardando os bytes
     * originais, sem reencodar para JPG — mesmo comportamento das
     * imagens de comentário — com os tetos de GIF dos comentários:
     * 5MB e 1600px no maior lado.
     */
    public static PostImageUpload validatePostImageUpload(MultipartFile uploadedFile) {
        if (uploadedFile == null || uploadedFile.isEmpty()) {
            throw new FileException("Nenhum arquivo de imagem foi enviado.");
        }
        String contentType = uploadedFile.getContentType() == null
                ? ""
                : uploadedFile.getContentType().toLowerCase(Locale.ROOT);
        if ("image/gif".equals(contentType)) {
            return validatePostGif(uploadedFile);
        }
        byte[] bytes = validateImageUpload(uploadedFile);
        String extension =
                switch (contentType) {
                    case "image/png" -> "png";
                    case "image/webp" -> "webp";
                    default -> "jpg";
                };
        return new PostImageUpload(bytes, contentType, extension);
    }

    private static PostImageUpload validatePostGif(MultipartFile uploadedFile) {
        String filename = uploadedFile.getOriginalFilename();
        String ext =
                filename == null ? "" : FilenameUtils.getExtension(filename).toLowerCase(Locale.ROOT);
        if (!"gif".equals(ext)) {
            throw new FileException("A extensão do arquivo não corresponde a uma imagem GIF.");
        }
        if (uploadedFile.getSize() > MAX_GIF_SIZE_BYTES) {
            throw new FileException("O GIF deve ter no máximo 5MB.");
        }
        final byte[] bytes;
        try {
            bytes = uploadedFile.getBytes();
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo.");
        }
        if (bytes.length < 6 || bytes[0] != 'G' || bytes[1] != 'I' || bytes[2] != 'F' || bytes[3] != '8') {
            throw new FileException("O conteúdo do arquivo não corresponde ao formato de imagem informado.");
        }
        long[] dimensions = ImageDimensions.gifDimensions(bytes);
        if (dimensions == null || dimensions[0] <= 0 || dimensions[1] <= 0) {
            throw new FileException("Não foi possível decodificar a imagem enviada.");
        }
        if (dimensions[0] > MAX_GIF_DIMENSION || dimensions[1] > MAX_GIF_DIMENSION) {
            throw new FileException("O GIF deve ter no máximo 1600px no maior lado.");
        }
        // GIF não carrega EXIF/XMP: os bytes originais sobem intactos,
        // com a animação preservada.
        return new PostImageUpload(bytes, "image/gif", "gif");
    }

    /** Arquivo de logo já validado (e, no SVG, sanitizado). */
    public record LogoUpload(byte[] bytes, String contentType, String extension) {}

    /**
     * Valida o upload da logo do portfólio: PNG/JPG/WebP com a mesma
     * validação dos posts e SVG com tratamento próprio — limite menor
     * (512KB), extensão/content-type conferidos e conteúdo sanitizado
     * por {@link SvgSanitizer} antes de hospedar, para script ou
     * referência externa nunca chegarem ao navegador do visitante.
     */
    public static LogoUpload validateLogoUpload(MultipartFile uploadedFile) {
        if (uploadedFile == null || uploadedFile.isEmpty()) {
            throw new FileException("Nenhum arquivo de logo foi enviado.");
        }
        String filename = uploadedFile.getOriginalFilename();
        String ext =
                filename == null ? "" : FilenameUtils.getExtension(filename).toLowerCase(Locale.ROOT);
        String contentType = uploadedFile.getContentType() == null
                ? ""
                : uploadedFile
                        .getContentType()
                        .toLowerCase(Locale.ROOT)
                        .split(";")[0]
                        .trim();

        if ("svg".equals(ext) || "image/svg+xml".equals(contentType)) {
            if (!"svg".equals(ext) || !"image/svg+xml".equals(contentType)) {
                throw new FileException("A extensão do arquivo não corresponde a um SVG válido.");
            }
            if (uploadedFile.getSize() > SvgSanitizer.MAX_SVG_SIZE_BYTES) {
                throw new FileException("O SVG da logo deve ter no máximo 512KB.");
            }
            final byte[] bytes;
            try {
                bytes = uploadedFile.getBytes();
            } catch (IOException e) {
                throw new FileException("Erro ao ler arquivo.");
            }
            return new LogoUpload(SvgSanitizer.sanitize(bytes), "image/svg+xml", "svg");
        }

        byte[] bytes = validateImageUpload(uploadedFile);
        String extension =
                switch (contentType) {
                    case "image/png" -> "png";
                    case "image/webp" -> "webp";
                    default -> "jpg";
                };
        return new LogoUpload(bytes, contentType, extension);
    }

    private static boolean hasExpectedMagicBytes(byte[] bytes, String contentType) {
        return switch (contentType) {
                // PNG: 89 50 4E 47 0D 0A 1A 0A
            case "image/png" -> bytes.length >= 8
                    && (bytes[0] & 0xFF) == 0x89
                    && bytes[1] == 'P'
                    && bytes[2] == 'N'
                    && bytes[3] == 'G'
                    && (bytes[4] & 0xFF) == 0x0D
                    && (bytes[5] & 0xFF) == 0x0A
                    && (bytes[6] & 0xFF) == 0x1A
                    && (bytes[7] & 0xFF) == 0x0A;
                // JPEG: FF D8 FF
            case "image/jpeg" -> bytes.length >= 3
                    && (bytes[0] & 0xFF) == 0xFF
                    && (bytes[1] & 0xFF) == 0xD8
                    && (bytes[2] & 0xFF) == 0xFF;
                // WebP: "RIFF" .... "WEBP"
            case "image/webp" -> bytes.length >= 12
                    && bytes[0] == 'R'
                    && bytes[1] == 'I'
                    && bytes[2] == 'F'
                    && bytes[3] == 'F'
                    && bytes[8] == 'W'
                    && bytes[9] == 'E'
                    && bytes[10] == 'B'
                    && bytes[11] == 'P';
            default -> false;
        };
    }
    /** Rejeita só dimensão absurda/bomba, pelo cabeçalho, sem decodificar o raster. */
    private static void assertPixelLimit(byte[] bytes, String contentType) {
        long[] dimensions =
                switch (contentType) {
                    case "image/png" -> ImageDimensions.pngDimensions(bytes);
                    case "image/jpeg" -> ImageDimensions.jpegDimensions(bytes);
                    case "image/webp" -> ImageDimensions.webpDimensions(bytes);
                    default -> null;
                };
        if (dimensions == null || dimensions[0] <= 0 || dimensions[1] <= 0) {
            throw new FileException("Não foi possível decodificar a imagem enviada.");
        }
        if (dimensions[0] > MAX_IMAGE_PIXELS / dimensions[1]) {
            throw new FileException(
                    "A imagem excede o limite de 50 megapixels.",
                    "IMAGE_TOO_MANY_PIXELS",
                    HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }
}
