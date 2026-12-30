package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.imgscalr.Scalr;
import org.springframework.web.multipart.MultipartFile;

/**
 * Conversão e recorte de imagens já validadas. Toda decodificação
 * passa pela {@link ImageProcessingQueue} e nasce reduzida (#1106):
 * nenhum fluxo materializa o raster integral de uma foto cuja forma
 * guardada é menor que a origem.
 */
public final class ImageConversion {

    /**
     * Teto do que é processado e guardado: 12 MP (#1106). Foto de
     * câmera acima disso (a validação aceita até 50 MP) é reduzida
     * preservando a proporção; fluxo com destino menor (perfil,
     * 612×612) vale pelo destino.
     */
    public static final long MAX_PROCESSED_PIXELS = 12_000_000L;

    /**
     * Teto do raster decodificado nos redutores de bytes: o
     * subsampling da decodificação mira este tamanho para o pico por
     * conversão ficar fechado (ver {@link ImageProcessingQueue}).
     */
    private static final long MAX_DECODED_PIXELS = 8_000_000L;

    private static final ImageProcessingQueue PROCESSING_QUEUE = ImageProcessingQueue.createDefault();

    private ImageConversion() {}

    /** Upload de foto quadrada (perfil): valida e decodifica já no tamanho final. */
    public static BufferedImage decodeSquareImage(MultipartFile uploadedFile, int size) {
        return decodeSquareImage(ImageUploadValidation.validateImageUpload(uploadedFile), size);
    }

    /**
     * Decodifica os bytes já validados direto para o quadrado final de
     * {@code size}×{@code size}: lê só a região central quadrada do
     * arquivo, com subsampling quando a origem é muito maior que o
     * destino, e desenha sobre fundo branco (o alfa compõe sobre o
     * branco, como na conversão para JPG). É o mesmo recorte central,
     * a mesma ampliação de imagem menor que o destino e o mesmo fundo
     * da cadeia antiga — sem o custo dela (#1106): a cadeia decodificava
     * o raster inteiro e o copiava em tamanho cheio na conversão para
     * RGB e no recorte, três rasters integrais vivos que estouravam o
     * heap de 192 MB do Render free já num PNG de 12 MP. Aqui o maior
     * raster é a região decodificada, de no máximo ~2× o destino.
     */
    public static BufferedImage decodeSquareImage(byte[] bytes, int size) {
        return PROCESSING_QUEUE.run(() -> decodeSquare(bytes, size));
    }

    private static BufferedImage decodeSquare(byte[] bytes, int size) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) {
                throw new FileException("Não foi possível decodificar a imagem enviada.");
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw new FileException("Não foi possível decodificar a imagem enviada.");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input);
                return drawSquare(readCenterSquare(reader, size), size);
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw new FileException("Erro ao ler arquivo.");
        }
    }

    /** Lê só o quadrado central da imagem, já subsamplado para perto do destino. */
    private static BufferedImage readCenterSquare(ImageReader reader, int size) throws IOException {
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        int side = Math.min(width, height);
        ImageReadParam param = reader.getDefaultReadParam();
        // Mesmo recorte do Scalr.crop antigo: origem em (largura/2 - lado/2).
        param.setSourceRegion(new Rectangle((width / 2) - (side / 2), (height / 2) - (side / 2), side, side));
        int subsampling = Math.max(1, side / (size * 2));
        if (subsampling > 1) {
            param.setSourceSubsampling(subsampling, subsampling, 0, 0);
        }
        BufferedImage decoded = reader.read(0, param);
        if (decoded == null) {
            throw new FileException("Não foi possível decodificar a imagem enviada.");
        }
        return decoded;
    }

    /**
     * Desenha a origem no quadrado final. Origem bem maior que o
     * destino desce em degraus de metade, como o resize incremental
     * antigo fazia, mas só com rasters já reduzidos.
     */
    private static BufferedImage drawSquare(BufferedImage source, int size) {
        BufferedImage current = source;
        while (current.getWidth() > size * 2) {
            current = drawScaled(current, current.getWidth() / 2);
        }
        return drawScaled(current, size);
    }

    private static BufferedImage drawScaled(BufferedImage source, int size) {
        BufferedImage scaled = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = scaled.createGraphics();
        try {
            // Fundo branco explícito em vez do drawImage com cor de
            // fundo, que alocava um raster intermediário do tamanho
            // da origem (o terceiro raster da #1106).
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, size, size);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(source, 0, 0, size, size, null);
            return scaled;
        } finally {
            graphics.dispose();
        }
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

    /**
     * Reduz os bytes à largura máxima e ao teto de 12 MP, preservando
     * formato e proporção (#1093 — capa do portfólio reduzida na
     * origem, como o avatar; #1106 — teto de pixels do que é guardado).
     * Imagem que já cabe nos dois tetos, ou que não decodifica, volta
     * com os bytes originais: a redução nunca quebra um upload que
     * hoje funciona.
     */
    public static byte[] limitWidth(byte[] bytes, String format, int maxWidth) {
        return reduceImage(bytes, format, maxWidth);
    }

    /**
     * Reduz os bytes só ao teto de 12 MP, preservando formato e
     * proporção (#1106): é o redutor das fotos guardadas sem destino
     * menor próprio (post, comentário, logo). Imagem que já cabe, ou
     * que não decodifica, volta com os bytes originais.
     */
    public static byte[] limitPixels(byte[] bytes, String format) {
        return reduceImage(bytes, format, Integer.MAX_VALUE);
    }

    /**
     * Núcleo dos redutores: confere o cabeçalho fora da fila (barato,
     * sem raster) e só entra na {@link ImageProcessingQueue} quando há
     * decodificação de verdade para fazer.
     */
    private static byte[] reduceImage(byte[] bytes, String format, int maxWidth) {
        int[] source = readDimensions(bytes);
        if (source == null) {
            return bytes;
        }
        int[] target = targetSize(source[0], source[1], maxWidth);
        if (target == null) {
            return bytes;
        }
        return PROCESSING_QUEUE.run(() -> decodeAndResize(bytes, format, target[0], target[1]));
    }

    /** Dimensões do cabeçalho, sem decodificar; {@code null} se nenhum leitor reconhece os bytes. */
    private static int[] readDimensions(byte[] bytes) {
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
                return new int[] {reader.getWidth(0), reader.getHeight(0)};
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            return null;
        }
    }

    /** Tamanho final sob os dois tetos; {@code null} se a imagem já cabe nos dois. */
    private static int[] targetSize(int width, int height, int maxWidth) {
        double scale = 1.0;
        if (width > maxWidth) {
            scale = (double) maxWidth / width;
        }
        long pixels = (long) width * height;
        if (pixels > MAX_PROCESSED_PIXELS) {
            scale = Math.min(scale, Math.sqrt((double) MAX_PROCESSED_PIXELS / pixels));
        }
        if (scale >= 1.0) {
            return null;
        }
        return new int[] {Math.max(1, (int) (width * scale)), Math.max(1, (int) (height * scale))};
    }

    private static byte[] decodeAndResize(byte[] bytes, String format, int targetWidth, int targetHeight) {
        final BufferedImage decoded;
        try {
            decoded = decodeSubsampled(bytes);
        } catch (IOException e) {
            return bytes;
        }
        if (decoded == null) {
            return bytes;
        }
        // Na faixa em que o passo do subsampling é grosseiro, a imagem
        // decodificada já pode nascer menor que o alvo: ela já respeita
        // os tetos e é reencodada como está, sem ampliar de volta.
        BufferedImage result = decoded;
        if (decoded.getWidth() > targetWidth || decoded.getHeight() > targetHeight) {
            result = Scalr.resize(decoded, Scalr.Method.ULTRA_QUALITY, Scalr.Mode.FIT_EXACT, targetWidth, targetHeight);
        }
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            return ImageIO.write(result, format, out) ? out.toByteArray() : bytes;
        } catch (IOException e) {
            return bytes;
        }
    }

    /**
     * Decodifica com subsampling mirando {@link #MAX_DECODED_PIXELS}:
     * o raster nasce perto do teto de processamento em vez do tamanho
     * integral da foto (#1106). {@code null} quando não há leitor ou a
     * decodificação não produz imagem.
     */
    private static BufferedImage decodeSubsampled(byte[] bytes) throws IOException {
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
                int subsampling = (int) Math.ceil(Math.sqrt((double) pixels / MAX_DECODED_PIXELS));
                ImageReadParam param = reader.getDefaultReadParam();
                if (subsampling > 1) {
                    param.setSourceSubsampling(subsampling, subsampling, 0, 0);
                }
                return reader.read(0, param);
            } finally {
                reader.dispose();
            }
        }
    }
}
