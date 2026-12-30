package com.myportfy.media.application;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import javax.imageio.ImageIO;
import org.springframework.web.multipart.MultipartFile;

/**
 * Processo filho do {@link ImageConversionMemoryTest} (#1106): roda a
 * conversão real do upload de foto de perfil sobre o arquivo dado, com
 * o heap limitado às flags de produção, e imprime o desfecho.
 * Sucesso: imprime {@code CONVERSAO_OK} e sai com código 0;
 * {@link OutOfMemoryError}: imprime {@code CONVERSAO_OOM} e sai 42.
 * Não é um teste: é o programa que o teste executa na JVM filha.
 */
public final class ImageConversionMemoryProbe {

    private ImageConversionMemoryProbe() {}

    /** MultipartFile em memória sobre os bytes do arquivo. */
    record InMemoryFile(byte[] bytes, String filename, String contentType) implements MultipartFile {
        @Override
        public String getName() {
            return "file";
        }

        @Override
        public String getOriginalFilename() {
            return filename;
        }

        @Override
        public String getContentType() {
            return contentType;
        }

        @Override
        public boolean isEmpty() {
            return bytes.length == 0;
        }

        @Override
        public long getSize() {
            return bytes.length;
        }

        @Override
        public byte[] getBytes() {
            return bytes;
        }

        @Override
        public InputStream getInputStream() {
            return new ByteArrayInputStream(bytes);
        }

        @Override
        public void transferTo(File dest) throws IOException {
            Files.write(dest.toPath(), bytes);
        }
    }

    public static void main(String[] args) {
        try {
            byte[] bytes = Files.readAllBytes(Path.of(args[0]));
            BufferedImage avatar =
                    ImageConversion.decodeSquareImage(new InMemoryFile(bytes, args[1], "image/png"), 612);
            // Passo seguinte do fluxo real (ManageProfilePicture.upload):
            // codifica o JPG final a partir do raster convertido.
            try (InputStream in = ImageConversion.getInputStream(avatar, "JPG")) {
                byte[] jpg = in.readAllBytes();
                System.out.printf("CONVERSAO_OK %dx%d jpg=%d%n", avatar.getWidth(), avatar.getHeight(), jpg.length);
            }
            // O redutor de bytes (post, comentário, portfólio) sobre a
            // mesma foto: a saída respeita o teto de 12 MP do que é
            // guardado (#1106).
            byte[] reduced = ImageConversion.limitPixels(bytes, "png");
            BufferedImage reducedImage = ImageIO.read(new ByteArrayInputStream(reduced));
            System.out.printf(
                    "REDUZIDA_OK %dx%d px=%d%n",
                    reducedImage.getWidth(),
                    reducedImage.getHeight(),
                    (long) reducedImage.getWidth() * reducedImage.getHeight());
        } catch (OutOfMemoryError e) {
            System.out.println("CONVERSAO_OOM " + e);
            System.exit(42);
        } catch (Exception e) {
            System.out.println("CONVERSAO_ERRO " + e);
            System.exit(1);
        }
    }
}
