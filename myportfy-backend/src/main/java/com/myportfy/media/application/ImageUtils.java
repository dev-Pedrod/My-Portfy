package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import javax.imageio.ImageIO;
import org.apache.commons.io.FilenameUtils;
import org.imgscalr.Scalr;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

public class ImageUtils {

    /** Limite de upload (alinhado ao spring.servlet.multipart.max-file-size). */
    public static final long MAX_IMAGE_SIZE_BYTES = 5L * 1024 * 1024;

    /**
     * Teto de pixels decodificados (25 MP). Arquivo pequeno pode
     * declarar dimensões enormes e virar gigabytes de raster no
     * ImageIO.read; as dimensões são lidas do cabeçalho e rejeitadas
     * antes de qualquer decodificação.
     */
    public static final long MAX_IMAGE_PIXELS = 25_000_000L;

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
            throw new FileException("A imagem deve ter no máximo 5MB.");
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

    /** Rejeita imagem acima do teto de pixels sem decodificar o raster. */
    private static void assertPixelLimit(byte[] bytes, String contentType) {
        long[] dimensions =
                switch (contentType) {
                    case "image/png" -> pngDimensions(bytes);
                    case "image/jpeg" -> jpegDimensions(bytes);
                    case "image/webp" -> webpDimensions(bytes);
                    default -> null;
                };
        if (dimensions == null || dimensions[0] <= 0 || dimensions[1] <= 0) {
            throw new FileException("Não foi possível decodificar a imagem enviada.");
        }
        if (dimensions[0] > MAX_IMAGE_PIXELS / dimensions[1]) {
            throw new FileException(
                    "A imagem excede o limite de 25 megapixels.",
                    "IMAGE_TOO_MANY_PIXELS",
                    HttpStatus.UNPROCESSABLE_ENTITY);
        }
    }

    private static long[] pngDimensions(byte[] b) {
        // IHDR é o primeiro chunk: largura/altura big-endian em 16/20.
        if (b.length < 24 || b[12] != 'I' || b[13] != 'H' || b[14] != 'D' || b[15] != 'R') {
            return null;
        }
        return new long[] {uint32be(b, 16), uint32be(b, 20)};
    }

    private static long[] jpegDimensions(byte[] b) {
        int i = 2;
        while (i + 9 < b.length) {
            if ((b[i] & 0xFF) != 0xFF) {
                return null;
            }
            int marker = b[i + 1] & 0xFF;
            if (marker == 0xD8 || marker == 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
                i += 2;
                continue;
            }
            int length = uint16be(b, i + 2);
            if (length < 2 || i + 2 + length > b.length) {
                return null;
            }
            boolean startOfFrame =
                    marker >= 0xC0 && marker <= 0xCF && marker != 0xC4 && marker != 0xC8 && marker != 0xCC;
            if (startOfFrame) {
                return new long[] {uint16be(b, i + 7), uint16be(b, i + 5)};
            }
            if (marker == 0xDA) {
                return null;
            }
            i += 2 + length;
        }
        return null;
    }

    private static long[] webpDimensions(byte[] b) {
        if (b.length < 21) {
            return null;
        }
        String chunk = new String(b, 12, 4, java.nio.charset.StandardCharsets.US_ASCII);
        return switch (chunk) {
            case "VP8X" -> b.length >= 30 ? new long[] {uint24le(b, 24) + 1, uint24le(b, 27) + 1} : null;
            case "VP8L" -> b.length >= 25 && (b[20] & 0xFF) == 0x2F
                    ? new long[] {
                        ((b[21] & 0xFF) | ((b[22] & 0x3F) << 8)) + 1L,
                        (((b[22] & 0xC0) >> 6) | ((b[23] & 0xFF) << 2) | ((b[24] & 0x0F) << 10)) + 1L
                    }
                    : null;
            case "VP8 " -> b.length >= 30 && (b[23] & 0xFF) == 0x9D && (b[24] & 0xFF) == 0x01 && (b[25] & 0xFF) == 0x2A
                    ? new long[] {uint16le(b, 26) & 0x3FFF, uint16le(b, 28) & 0x3FFF}
                    : null;
            default -> null;
        };
    }

    private static long uint32be(byte[] b, int offset) {
        return ((long) (b[offset] & 0xFF) << 24)
                | ((b[offset + 1] & 0xFF) << 16)
                | ((b[offset + 2] & 0xFF) << 8)
                | (b[offset + 3] & 0xFF);
    }

    private static int uint16be(byte[] b, int offset) {
        return ((b[offset] & 0xFF) << 8) | (b[offset + 1] & 0xFF);
    }

    private static int uint16le(byte[] b, int offset) {
        return (b[offset] & 0xFF) | ((b[offset + 1] & 0xFF) << 8);
    }

    private static long uint24le(byte[] b, int offset) {
        return (b[offset] & 0xFF) | ((long) (b[offset + 1] & 0xFF) << 8) | ((long) (b[offset + 2] & 0xFF) << 16);
    }

    public static BufferedImage getJpgImageFromFile(MultipartFile uploadedFile) {
        byte[] bytes = validateImageUpload(uploadedFile);
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(bytes));
            if (img == null) {
                throw new FileException("Não foi possível decodificar a imagem enviada.");
            }
            // Normaliza PNG/WebP (com ou sem alfa) para RGB, formato do JPG final.
            if (img.getType() != BufferedImage.TYPE_INT_RGB) {
                img = pngToJpg(img);
            }
            return img;
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo.");
        }
    }

    public static BufferedImage pngToJpg(BufferedImage img) {
        BufferedImage jpgImage = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_INT_RGB);
        jpgImage.createGraphics().drawImage(img, 0, 0, Color.WHITE, null);
        return jpgImage;
    }

    public static InputStream getInputStream(BufferedImage img, String extension) {
        try {
            ByteArrayOutputStream os = new ByteArrayOutputStream();
            ImageIO.write(img, extension, os);
            return new ByteArrayInputStream(os.toByteArray());
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo");
        }
    }

    public static BufferedImage cropSquare(BufferedImage sourceImg) {
        int min = Math.min(sourceImg.getHeight(), sourceImg.getWidth());
        return Scalr.crop(
                sourceImg, (sourceImg.getWidth() / 2) - (min / 2), (sourceImg.getHeight() / 2) - (min / 2), min, min);
    }

    public static BufferedImage resize(BufferedImage sourceImg, int size) {
        return Scalr.resize(sourceImg, Scalr.Method.ULTRA_QUALITY, size);
    }
}
