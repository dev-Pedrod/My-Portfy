package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import javax.imageio.ImageIO;
import org.imgscalr.Scalr;
import org.springframework.web.multipart.MultipartFile;

/** Conversão e recorte de imagens já validadas. */
public final class ImageConversion {

    private ImageConversion() {}

    public static BufferedImage getJpgImageFromFile(MultipartFile uploadedFile) {
        byte[] bytes = ImageUploadValidation.validateImageUpload(uploadedFile);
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

    /**
     * Reduz os bytes à largura máxima, preservando formato e proporção
     * (#1093 — capa do portfólio reduzida na origem, como o avatar).
     * Imagem que já cabe, ou que não decodifica, volta com os bytes
     * originais: o teto nunca quebra um upload que hoje funciona.
     */
    public static byte[] limitWidth(byte[] bytes, String format, int maxWidth) {
        final BufferedImage image;
        try {
            image = ImageIO.read(new ByteArrayInputStream(bytes));
        } catch (IOException e) {
            return bytes;
        }
        if (image == null || image.getWidth() <= maxWidth) {
            return bytes;
        }
        BufferedImage resized = Scalr.resize(image, Scalr.Method.ULTRA_QUALITY, Scalr.Mode.FIT_TO_WIDTH, maxWidth);
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            return ImageIO.write(resized, format, out) ? out.toByteArray() : bytes;
        } catch (IOException e) {
            return bytes;
        }
    }
}
