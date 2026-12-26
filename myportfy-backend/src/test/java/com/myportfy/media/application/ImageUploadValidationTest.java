package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.shared.domain.FileException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

class ImageUploadValidationTest {

    // Regressão da #157 — coberto por este teste (auditoria #734).
    @Test
    void pngPequenoComDimensoesEnormesEhRejeitadoSemDecodificar() {
        MockMultipartFile bomb = new MockMultipartFile("file", "bomb.png", "image/png", pngHeader(100_000, 100_000));

        assertThatThrownBy(() -> ImageUploadValidation.validateImageUpload(bomb))
                .isInstanceOf(FileException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.UNPROCESSABLE_ENTITY, "IMAGE_TOO_MANY_PIXELS");
        assertThatThrownBy(() -> ImageConversion.getJpgImageFromFile(bomb)).isInstanceOf(FileException.class);
    }

    @Test
    void jpegEWebpAcimaDoTetoSaoRejeitados() {
        MockMultipartFile jpeg = new MockMultipartFile("file", "bomb.jpg", "image/jpeg", jpegHeader(20_000, 20_000));
        MockMultipartFile webp =
                new MockMultipartFile("file", "bomb.webp", "image/webp", webpVp8xHeader(20_000, 20_000));

        assertThatThrownBy(() -> ImageUploadValidation.validateImageUpload(jpeg))
                .isInstanceOf(FileException.class);
        assertThatThrownBy(() -> ImageUploadValidation.validateImageUpload(webp))
                .isInstanceOf(FileException.class);
    }

    @Test
    void imagemNormalPassaNaValidacao() throws Exception {
        BufferedImage image = new BufferedImage(4, 3, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        MockMultipartFile file = new MockMultipartFile("file", "foto.png", "image/png", out.toByteArray());

        assertThat(ImageUploadValidation.validateImageUpload(file)).isEqualTo(out.toByteArray());
        assertThat(ImageConversion.getJpgImageFromFile(file).getWidth()).isEqualTo(4);
    }

    @Test
    void validacaoRemoveExifAntesDoStorage() throws Exception {
        // Foto do portfólio, logo raster e entradas de post/perfil
        // passam por validateImageUpload/validateLogoUpload.
        BufferedImage image = new BufferedImage(4, 3, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", jpeg);
        byte[] payload = "Exif\0\0GPSLatitude:-19.9167".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        ByteArrayOutputStream dirty = new ByteArrayOutputStream();
        dirty.write(jpeg.toByteArray(), 0, 2);
        dirty.write(0xFF);
        dirty.write(0xE1);
        dirty.write((payload.length + 2) >> 8);
        dirty.write(payload.length + 2);
        dirty.write(payload, 0, payload.length);
        dirty.write(jpeg.toByteArray(), 2, jpeg.size() - 2);
        MockMultipartFile file = new MockMultipartFile("file", "foto.jpg", "image/jpeg", dirty.toByteArray());

        String validated = new String(
                ImageUploadValidation.validateImageUpload(file), java.nio.charset.StandardCharsets.ISO_8859_1);
        String logo = new String(
                ImageUploadValidation.validateLogoUpload(file).bytes(), java.nio.charset.StandardCharsets.ISO_8859_1);

        assertThat(validated).doesNotContain("Exif").doesNotContain("GPSLatitude");
        assertThat(logo).doesNotContain("Exif").doesNotContain("GPSLatitude");
        assertThat(ImageConversion.getJpgImageFromFile(file).getWidth()).isEqualTo(4);
    }

    private static byte[] pngHeader(int width, int height) {
        ByteBuffer buffer = ByteBuffer.allocate(33);
        buffer.put(new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        buffer.putInt(13);
        buffer.put(new byte[] {'I', 'H', 'D', 'R'});
        buffer.putInt(width);
        buffer.putInt(height);
        buffer.put(new byte[] {8, 2, 0, 0, 0});
        buffer.putInt(0);
        return buffer.array();
    }

    private static byte[] jpegHeader(int width, int height) {
        ByteBuffer buffer = ByteBuffer.allocate(21);
        buffer.put(new byte[] {(byte) 0xFF, (byte) 0xD8});
        buffer.put(new byte[] {(byte) 0xFF, (byte) 0xC0});
        buffer.putShort((short) 17);
        buffer.put((byte) 8);
        buffer.putShort((short) height);
        buffer.putShort((short) width);
        buffer.put(new byte[] {3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1});
        return buffer.array();
    }

    private static byte[] webpVp8xHeader(int width, int height) {
        ByteBuffer buffer = ByteBuffer.allocate(30);
        buffer.put(new byte[] {'R', 'I', 'F', 'F'});
        buffer.putInt(22);
        buffer.put(new byte[] {'W', 'E', 'B', 'P', 'V', 'P', '8', 'X'});
        buffer.putInt(10);
        buffer.putInt(0);
        putUint24le(buffer, width - 1);
        putUint24le(buffer, height - 1);
        return buffer.array();
    }

    private static void putUint24le(ByteBuffer buffer, int value) {
        buffer.put((byte) value);
        buffer.put((byte) (value >> 8));
        buffer.put((byte) (value >> 16));
    }
}
