package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * EXIF (GPS/câmera), XMP e texto embutido saem dos bytes antes do
 * storage sem reencodificar: a imagem limpa continua abrindo com as
 * mesmas dimensões e imagem sem metadado passa intacta.
 */
class ImageMetadataStripperTest {

    private static final String GPS = "GPSLatitude:-19.9167,GPSLongitude:-43.9345";

    @Test
    void jpegComExifPerdeApp1EContinuaAbrindo() throws Exception {
        byte[] jpeg = imageBytes("jpg");
        byte[] withExif = insertAfter(jpeg, 2, jpegSegment(0xE1,
                ("Exif\0\0" + GPS).getBytes(StandardCharsets.US_ASCII)));
        byte[] withComment = insertAfter(withExif, 2, jpegSegment(0xFE,
                GPS.getBytes(StandardCharsets.US_ASCII)));

        byte[] clean = ImageMetadataStripper.strip(withComment, "image/jpeg");

        assertThat(new String(clean, StandardCharsets.ISO_8859_1))
                .doesNotContain("Exif").doesNotContain(GPS);
        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(clean));
        assertThat(decoded).isNotNull();
        assertThat(decoded.getWidth()).isEqualTo(6);
        assertThat(decoded.getHeight()).isEqualTo(4);
    }

    @Test
    void jpegProgressivoPerdeApp1EntreScans() {
        // SOI + SOS + scan (com FF00 escapado e restart FFD0) + APP1
        // com EXIF + EOI: o metadado entre scans também sai e o scan
        // fica byte a byte.
        ByteArrayOutputStream dirty = new ByteArrayOutputStream();
        dirty.write(0xFF);
        dirty.write(0xD8);
        byte[] sos = jpegSegment(0xDA, new byte[]{1, 1, 0, 0, 63, 0});
        dirty.write(sos, 0, sos.length);
        byte[] scan = {0x11, 0x22, (byte) 0xFF, 0x00, 0x33,
                (byte) 0xFF, (byte) 0xD0, 0x44};
        dirty.write(scan, 0, scan.length);
        byte[] app1 = jpegSegment(0xE1,
                ("Exif\0\0" + GPS).getBytes(StandardCharsets.US_ASCII));
        dirty.write(app1, 0, app1.length);
        dirty.write(0xFF);
        dirty.write(0xD9);

        byte[] clean = ImageMetadataStripper.strip(
                dirty.toByteArray(), "image/jpeg");

        assertThat(new String(clean, StandardCharsets.ISO_8859_1))
                .doesNotContain("Exif").doesNotContain(GPS);
        assertThat(clean).hasSize(2 + sos.length + scan.length + 2);
    }

    @Test
    void pngComExifETextoPerdeChunksEContinuaAbrindo() throws Exception {
        byte[] png = imageBytes("png");
        int afterIhdr = 8 + 12 + 13;
        byte[] dirty = insertAfter(png, afterIhdr, pngChunk("eXIf",
                GPS.getBytes(StandardCharsets.US_ASCII)));
        dirty = insertAfter(dirty, afterIhdr, pngChunk("tEXt",
                ("Comment\0" + GPS).getBytes(StandardCharsets.US_ASCII)));

        byte[] clean = ImageMetadataStripper.strip(dirty, "image/png");

        assertThat(new String(clean, StandardCharsets.ISO_8859_1))
                .doesNotContain("eXIf").doesNotContain(GPS);
        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(clean));
        assertThat(decoded).isNotNull();
        assertThat(decoded.getWidth()).isEqualTo(6);
        assertThat(decoded.getHeight()).isEqualTo(4);
    }

    @Test
    void webpComExifEXmpPerdeChunksELimpaFlagsVp8x() {
        // VP8X (flags EXIF|XMP) + VP8L mínimo + EXIF + XMP.
        byte[] vp8x = webpChunk("VP8X", new byte[]{
                0x0C, 0, 0, 0, 5, 0, 0, 3, 0, 0});
        byte[] vp8l = webpChunk("VP8L", new byte[]{0x2F, 0x05, 0x40, 0x0C, 0x00});
        byte[] exif = webpChunk("EXIF", GPS.getBytes(StandardCharsets.US_ASCII));
        byte[] xmp = webpChunk("XMP ", GPS.getBytes(StandardCharsets.US_ASCII));
        byte[] dirty = riff(vp8x, vp8l, exif, xmp);

        byte[] clean = ImageMetadataStripper.strip(dirty, "image/webp");

        assertThat(new String(clean, StandardCharsets.ISO_8859_1))
                .doesNotContain("EXIF").doesNotContain("XMP").doesNotContain(GPS);
        // Flags do VP8X sem EXIF/XMP e tamanho RIFF coerente.
        assertThat(clean[20] & 0x0C).isZero();
        long riffSize = (clean[4] & 0xFFL) | ((clean[5] & 0xFFL) << 8)
                | ((clean[6] & 0xFFL) << 16) | ((clean[7] & 0xFFL) << 24);
        assertThat(riffSize).isEqualTo(clean.length - 8L);
        assertThat(clean).hasSize(12 + vp8x.length + vp8l.length);
    }

    @Test
    void imagemSemMetadadoPassaIntacta() throws Exception {
        byte[] jpeg = imageBytes("jpg");
        byte[] png = imageBytes("png");

        assertThat(ImageMetadataStripper.strip(jpeg, "image/jpeg")).isSameAs(jpeg);
        assertThat(ImageMetadataStripper.strip(png, "image/png")).isSameAs(png);
        // GIF não carrega EXIF e não é tocado.
        byte[] gif = "GIF89a".getBytes(StandardCharsets.US_ASCII);
        assertThat(ImageMetadataStripper.strip(gif, "image/gif")).isSameAs(gif);
    }

    @Test
    void estruturaMalformadaEhRejeitadaEmVezDeSubirSemLimpar() {
        byte[] truncatedJpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF,
                (byte) 0xE1, 0x10, 0x00, 'E', 'x'};
        assertThatThrownBy(() ->
                ImageMetadataStripper.strip(truncatedJpeg, "image/jpeg"))
                .isInstanceOf(FileException.class);

        byte[] truncatedPng = new byte[20];
        truncatedPng[11] = 13;
        System.arraycopy("IHDR".getBytes(StandardCharsets.US_ASCII), 0,
                truncatedPng, 12, 4);
        assertThatThrownBy(() ->
                ImageMetadataStripper.strip(truncatedPng, "image/png"))
                .isInstanceOf(FileException.class);
    }

    private static byte[] imageBytes(String format) throws Exception {
        BufferedImage image = new BufferedImage(6, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, format, out);
        return out.toByteArray();
    }

    private static byte[] insertAfter(byte[] base, int offset, byte[] insert) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(base, 0, offset);
        out.write(insert, 0, insert.length);
        out.write(base, offset, base.length - offset);
        return out.toByteArray();
    }

    private static byte[] jpegSegment(int marker, byte[] payload) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(0xFF);
        out.write(marker);
        int length = payload.length + 2;
        out.write(length >> 8);
        out.write(length);
        out.write(payload, 0, payload.length);
        return out.toByteArray();
    }

    private static byte[] pngChunk(String type, byte[] payload) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeUint32be(out, payload.length);
        byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
        out.write(typeBytes, 0, 4);
        out.write(payload, 0, payload.length);
        CRC32 crc = new CRC32();
        crc.update(typeBytes);
        crc.update(payload);
        writeUint32be(out, (int) crc.getValue());
        return out.toByteArray();
    }

    private static void writeUint32be(ByteArrayOutputStream out, int value) {
        out.write(value >> 24);
        out.write(value >> 16);
        out.write(value >> 8);
        out.write(value);
    }

    private static byte[] webpChunk(String type, byte[] payload) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
        out.write(typeBytes, 0, 4);
        out.write(payload.length);
        out.write(payload.length >> 8);
        out.write(payload.length >> 16);
        out.write(payload.length >> 24);
        out.write(payload, 0, payload.length);
        if (payload.length % 2 == 1) {
            out.write(0);
        }
        return out.toByteArray();
    }

    private static byte[] riff(byte[]... chunks) {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        for (byte[] chunk : chunks) {
            body.write(chunk, 0, chunk.length);
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] riff = "RIFF".getBytes(StandardCharsets.US_ASCII);
        byte[] webp = "WEBP".getBytes(StandardCharsets.US_ASCII);
        out.write(riff, 0, 4);
        int size = 4 + body.size();
        out.write(size);
        out.write(size >> 8);
        out.write(size >> 16);
        out.write(size >> 24);
        out.write(webp, 0, 4);
        byte[] bodyBytes = body.toByteArray();
        out.write(bodyBytes, 0, bodyBytes.length);
        return out.toByteArray();
    }
}
