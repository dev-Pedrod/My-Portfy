package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.assertj.core.data.Offset;
import org.junit.jupiter.api.Test;

/**
 * Conversões de imagem dos uploads: teto de largura na origem (#1093)
 * e decodificação já reduzida da foto quadrada (#1106).
 */
class ImageConversionTest {

    private static byte[] png(BufferedImage image) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    private static byte[] png(int width, int height) throws Exception {
        return png(new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB));
    }

    private static BufferedImage bands(int width, int height) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setColor(Color.RED);
        graphics.fillRect(0, 0, width / 3, height);
        graphics.setColor(Color.GREEN);
        graphics.fillRect(width / 3, 0, width / 3, height);
        graphics.setColor(Color.BLUE);
        graphics.fillRect(2 * (width / 3), 0, width - 2 * (width / 3), height);
        graphics.dispose();
        return image;
    }

    private static void assertColorClose(BufferedImage image, int x, int y, int red, int green, int blue) {
        int rgb = image.getRGB(x, y);
        assertThat((rgb >> 16) & 0xFF).isCloseTo(red, Offset.offset(4));
        assertThat((rgb >> 8) & 0xFF).isCloseTo(green, Offset.offset(4));
        assertThat(rgb & 0xFF).isCloseTo(blue, Offset.offset(4));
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

    @Test
    void imagemMuitoAlemDoDobroDoTetoTambemReduz() throws Exception {
        // Acima do dobro do teto a decodificação usa subsampling (#1106);
        // o resultado final é o mesmo: largura no teto, proporção mantida.
        byte[] resized = ImageConversion.limitWidth(png(4999, 2500), "png", 1600);
        BufferedImage result = ImageIO.read(new ByteArrayInputStream(resized));
        assertThat(result.getWidth()).isEqualTo(1600);
        assertThat(result.getHeight()).isEqualTo(800);
    }

    @Test
    void larguraDentroDoTetoMasPixelsAcimaReduzPeloTetoDePixels() throws Exception {
        // Panorama 1600x10000: a largura já cabe nos 1600, mas são
        // 16 MP — o teto de 12 MP do que é guardado também reduz (#1106).
        byte[] resized = ImageConversion.limitWidth(png(1600, 10000), "png", 1600);
        BufferedImage result = ImageIO.read(new ByteArrayInputStream(resized));
        assertThat(result.getWidth()).isLessThanOrEqualTo(1600);
        assertThat((long) result.getWidth() * result.getHeight())
                .isLessThanOrEqualTo(ImageConversion.MAX_PROCESSED_PIXELS);
        assertThat(result.getHeight()).isEqualTo(result.getWidth() * 10000 / 1600);
    }

    @Test
    void fotoAbaixoDoTetoDePixelsVoltaComOsBytesOriginais() throws Exception {
        byte[] original = png(1200, 900);
        assertThat(ImageConversion.limitPixels(original, "png")).isSameAs(original);
    }

    @Test
    void fotoAcimaDoTetoDePixelsEhReduzidaPreservandoAProporcao() throws Exception {
        // 4999x2500 = ~12,5 MP: reduz para caber nos 12 MP guardados,
        // sem passar do teto e mantendo a proporção de 2:1 (#1106).
        byte[] reduced = ImageConversion.limitPixels(png(4999, 2500), "png");
        BufferedImage result = ImageIO.read(new ByteArrayInputStream(reduced));
        assertThat((long) result.getWidth() * result.getHeight())
                .isLessThanOrEqualTo(ImageConversion.MAX_PROCESSED_PIXELS);
        assertThat(result.getWidth()).isEqualTo(2500);
        assertThat(result.getHeight()).isEqualTo(1250);
    }

    @Test
    void fotoQuadradaNasceNoTamanhoFinalComRecorteCentral() throws Exception {
        // 2000x1000 em três faixas: o quadrado central (x de 500 a 1500)
        // começa no vermelho, cruza o verde inteiro e termina no azul.
        BufferedImage avatar = ImageConversion.decodeSquareImage(png(bands(2000, 1000)), 612);

        assertThat(avatar.getWidth()).isEqualTo(612);
        assertThat(avatar.getHeight()).isEqualTo(612);
        assertThat(avatar.getType()).isEqualTo(BufferedImage.TYPE_INT_RGB);
        assertColorClose(avatar, 5, 306, 255, 0, 0);
        assertColorClose(avatar, 306, 306, 0, 255, 0);
        assertColorClose(avatar, 606, 306, 0, 0, 255);
    }

    @Test
    void fotoMenorQueODestinoEhAmpliadaComoAntes() throws Exception {
        BufferedImage avatar = ImageConversion.decodeSquareImage(png(300, 200), 612);

        assertThat(avatar.getWidth()).isEqualTo(612);
        assertThat(avatar.getHeight()).isEqualTo(612);
    }

    @Test
    void alfaCompoeSobreFundoBranco() throws Exception {
        BufferedImage translucent = new BufferedImage(800, 800, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = translucent.createGraphics();
        graphics.setColor(new Color(255, 0, 0, 128));
        graphics.fillRect(0, 0, 800, 800);
        graphics.dispose();

        BufferedImage avatar = ImageConversion.decodeSquareImage(png(translucent), 612);

        assertColorClose(avatar, 306, 306, 255, 127, 127);
    }

    @Test
    void transparenciaTotalViraBranco() throws Exception {
        BufferedImage avatar = ImageConversion.decodeSquareImage(png(800, 800), 612);

        assertThat(avatar.getRGB(306, 306)).isEqualTo(Color.WHITE.getRGB());
    }

    @Test
    void jpegTambemDecodificaParaOQuadradoFinal() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(bands(800, 600), "jpg", out);

        BufferedImage avatar = ImageConversion.decodeSquareImage(out.toByteArray(), 612);

        assertThat(avatar.getWidth()).isEqualTo(612);
        assertThat(avatar.getHeight()).isEqualTo(612);
        assertColorClose(avatar, 306, 306, 0, 255, 0);
    }
}
