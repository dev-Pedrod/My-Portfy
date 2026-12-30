package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

/** Teto de largura na origem (#1093 — capa do portfólio). */
class ImageConversionTest {

    private static byte[] png(int width, int height) throws Exception {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    @Test
    void reduzImagemMaiorQueOTetoPreservandoAProporcao() throws Exception {
        byte[] resized = ImageConversion.limitWidth(png(2000, 1000), "png", 1600);
        BufferedImage result = ImageIO.read(new ByteArrayInputStream(resized));
        assertThat(result.getWidth()).isEqualTo(1600);
        assertThat(result.getHeight()).isEqualTo(800);
    }

    @Test
    void imagemDentroDoTetoVoltaComOsBytesOriginais() throws Exception {
        byte[] original = png(800, 400);
        assertThat(ImageConversion.limitWidth(original, "png", 1600)).isSameAs(original);
    }

    @Test
    void bytesQueNaoDecodificamVoltamIntactos() {
        byte[] invalid = "não é uma imagem".getBytes(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(ImageConversion.limitWidth(invalid, "png", 1600)).isSameAs(invalid);
    }
}
