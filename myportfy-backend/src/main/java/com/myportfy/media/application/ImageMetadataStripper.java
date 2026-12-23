package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/**
 * Remove metadados de privacidade (EXIF com GPS/modelo de câmera, XMP e
 * textos embutidos) dos bytes crus antes do storage, sem decodificar nem
 * reencodificar a imagem: só descarta os segmentos/chunks de metadado de
 * cada formato, então qualidade, transparência e animação ficam intactas
 * e o custo no servidor é uma passada linear pelos bytes.
 *
 * <ul>
 *   <li>JPEG: segmentos APP1 (EXIF/XMP) e COM (comentário livre);</li>
 *   <li>PNG: chunks {@code eXIf} e de texto ({@code tEXt}/{@code iTXt}/
 *       {@code zTXt});</li>
 *   <li>WebP: chunks {@code EXIF}/{@code XMP }, com os bits de presença
 *       do VP8X limpos e o tamanho RIFF recalculado.</li>
 * </ul>
 *
 * GIF não carrega EXIF e passa intacto (animação preservada). Estrutura
 * malformada é rejeitada em vez de subir bytes que não deu para limpar.
 * Sem nada para remover, devolve o array original sem copiar.
 */
public final class ImageMetadataStripper {

    private static final Set<String> PNG_METADATA_CHUNKS = Set.of("eXIf", "tEXt", "iTXt", "zTXt");
    private static final Set<String> WEBP_METADATA_CHUNKS = Set.of("EXIF", "XMP ");

    private ImageMetadataStripper() {}

    public static byte[] strip(byte[] bytes, String contentType) {
        String type = contentType == null
                ? ""
                : contentType.toLowerCase(Locale.ROOT).split(";")[0].trim();
        return switch (type) {
            case "image/jpeg" -> stripJpeg(bytes);
            case "image/png" -> stripPng(bytes);
            case "image/webp" -> stripWebp(bytes);
            default -> bytes;
        };
    }

    private static byte[] stripJpeg(byte[] b) {
        if (b.length < 4 || (b[0] & 0xFF) != 0xFF || (b[1] & 0xFF) != 0xD8) {
            throw malformed();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream(b.length);
        out.write(b, 0, 2);
        boolean removed = false;
        int i = 2;
        while (i < b.length) {
            int markerStart = i;
            Marker marker = readMarker(b, i);
            i = marker.after();
            if (marker.code() == 0xDA) {
                // SOS: JPEG progressivo tem vários scans com segmentos
                // entre eles, então o laço continua depois do scan
                // (um APP1 escondido entre scans também sai).
                i = copyScan(b, markerStart, i, out);
                continue;
            }
            if (marker.code() == 0xD9) {
                out.write(b, markerStart, i - markerStart);
                // Bytes depois do EOI não fazem parte da imagem e podem
                // esconder metadado: não sobem.
                return (removed || i < b.length) ? out.toByteArray() : b;
            }
            if (marker.code() == 0x01 || (marker.code() >= 0xD0 && marker.code() <= 0xD7)) {
                out.write(b, markerStart, i - markerStart);
                continue;
            }
            int segmentEnd = segmentEnd(b, i);
            // APP1 guarda EXIF (GPS, câmera) e XMP; COM é texto livre.
            if (marker.code() == 0xE1 || marker.code() == 0xFE) {
                removed = true;
            } else {
                out.write(b, markerStart, segmentEnd - markerStart);
            }
            i = segmentEnd;
        }
        throw malformed();
    }

    /** Marcador JPEG lido: o código e o índice logo depois dele. */
    private record Marker(int code, int after) {}

    /**
     * Lê o marcador em {@code start}: exige o {@code FF}, pula os
     * {@code FF} de preenchimento e devolve o byte do marcador.
     */
    private static Marker readMarker(byte[] b, int start) {
        if ((b[start] & 0xFF) != 0xFF) {
            throw malformed();
        }
        int i = start;
        while (i < b.length && (b[i] & 0xFF) == 0xFF) {
            i++;
        }
        if (i >= b.length) {
            throw malformed();
        }
        return new Marker(b[i] & 0xFF, i + 1);
    }

    /**
     * Copia o segmento SOS (cabeçalho + scan comprimido) até o fim
     * do scan e devolve o índice seguinte.
     */
    private static int copyScan(byte[] b, int markerStart, int contentStart, ByteArrayOutputStream out) {
        if (contentStart + 2 > b.length) {
            throw malformed();
        }
        int length = uint16be(b, contentStart);
        int scanStart = contentStart + length;
        if (length < 2 || scanStart > b.length) {
            throw malformed();
        }
        int end = scanEnd(b, scanStart);
        out.write(b, markerStart, end - markerStart);
        return end;
    }

    /** Fim validado de um segmento com prefixo de tamanho. */
    private static int segmentEnd(byte[] b, int contentStart) {
        if (contentStart + 2 > b.length) {
            throw malformed();
        }
        int length = uint16be(b, contentStart);
        int end = contentStart + length;
        if (length < 2 || end > b.length) {
            throw malformed();
        }
        return end;
    }

    /**
     * Fim do scan comprimido: {@code FF00} é byte escapado e
     * {@code FFD0}–{@code FFD7} são restart markers, ambos parte do
     * scan; qualquer outro {@code FFxx} encerra o scan.
     */
    private static int scanEnd(byte[] b, int start) {
        int i = start;
        while (i < b.length) {
            if ((b[i] & 0xFF) != 0xFF) {
                i++;
                continue;
            }
            int j = i + 1;
            while (j < b.length && (b[j] & 0xFF) == 0xFF) {
                j++;
            }
            if (j >= b.length) {
                throw malformed();
            }
            int marker = b[j] & 0xFF;
            if (marker == 0x00 || (marker >= 0xD0 && marker <= 0xD7)) {
                i = j + 1;
                continue;
            }
            return i;
        }
        throw malformed();
    }

    private static byte[] stripPng(byte[] b) {
        if (b.length < 8) {
            throw malformed();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream(b.length);
        out.write(b, 0, 8);
        boolean removed = false;
        int i = 8;
        while (i < b.length) {
            if (i + 12 > b.length) {
                throw malformed();
            }
            long length = uint32be(b, i);
            long chunkEnd = (long) i + 12 + length;
            if (chunkEnd > b.length) {
                throw malformed();
            }
            String type = new String(b, i + 4, 4, StandardCharsets.US_ASCII);
            if (PNG_METADATA_CHUNKS.contains(type)) {
                removed = true;
            } else {
                out.write(b, i, (int) (chunkEnd - i));
            }
            i = (int) chunkEnd;
            if ("IEND".equals(type)) {
                // Trailing depois do IEND não sobe junto.
                return (removed || i < b.length) ? out.toByteArray() : b;
            }
        }
        throw malformed();
    }

    private static byte[] stripWebp(byte[] b) {
        if (b.length < 12) {
            throw malformed();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream(b.length);
        out.write(b, 0, 12);
        boolean removed = false;
        int i = 12;
        while (i < b.length) {
            if (i + 8 > b.length) {
                throw malformed();
            }
            String type = new String(b, i, 4, StandardCharsets.US_ASCII);
            long length = uint32le(b, i + 4);
            long chunkEnd = (long) i + 8 + length + (length % 2);
            if (chunkEnd > b.length) {
                throw malformed();
            }
            if (WEBP_METADATA_CHUNKS.contains(type)) {
                removed = true;
            } else {
                int start = out.size();
                out.write(b, i, (int) (chunkEnd - i));
                if ("VP8X".equals(type) && length >= 1) {
                    // Limpa os bits EXIF (0x08) e XMP (0x04) das flags do
                    // VP8X para o arquivo não anunciar metadado removido.
                    byte[] written = out.toByteArray();
                    byte flags = written[start + 8];
                    if ((flags & 0x0C) != 0) {
                        written[start + 8] = (byte) (flags & ~0x0C);
                        out.reset();
                        out.write(written, 0, written.length);
                        removed = true;
                    }
                }
            }
            i = (int) chunkEnd;
        }
        if (!removed) {
            return b;
        }
        byte[] result = out.toByteArray();
        // Tamanho RIFF = total - 8 (assinatura + campo de tamanho).
        long riffSize = (long) result.length - 8;
        result[4] = (byte) riffSize;
        result[5] = (byte) (riffSize >> 8);
        result[6] = (byte) (riffSize >> 16);
        result[7] = (byte) (riffSize >> 24);
        return result;
    }

    private static FileException malformed() {
        return new FileException("Não foi possível decodificar a imagem enviada.");
    }

    private static int uint16be(byte[] b, int offset) {
        return ((b[offset] & 0xFF) << 8) | (b[offset + 1] & 0xFF);
    }

    private static long uint32be(byte[] b, int offset) {
        return ((long) (b[offset] & 0xFF) << 24)
                | ((b[offset + 1] & 0xFF) << 16)
                | ((b[offset + 2] & 0xFF) << 8)
                | (b[offset + 3] & 0xFF);
    }

    private static long uint32le(byte[] b, int offset) {
        return (b[offset] & 0xFF)
                | ((long) (b[offset + 1] & 0xFF) << 8)
                | ((long) (b[offset + 2] & 0xFF) << 16)
                | ((long) (b[offset + 3] & 0xFF) << 24);
    }
}
