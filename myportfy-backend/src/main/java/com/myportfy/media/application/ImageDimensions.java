package com.myportfy.media.application;

/** Dimensões lidas do cabeçalho PNG/JPEG/WebP/GIF sem decodificar a imagem. */
final class ImageDimensions {

    private ImageDimensions() {}

    static long[] pngDimensions(byte[] b) {
        // IHDR é o primeiro chunk: largura/altura big-endian em 16/20.
        if (b.length < 24 || b[12] != 'I' || b[13] != 'H' || b[14] != 'D' || b[15] != 'R') {
            return null;
        }
        return new long[] {uint32be(b, 16), uint32be(b, 20)};
    }

    static long[] jpegDimensions(byte[] b) {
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

    static long[] webpDimensions(byte[] b) {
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

    static long[] gifDimensions(byte[] b) {
        // Cabeçalho lógico da tela: largura/altura little-endian
        // em 6/8, logo após a assinatura "GIF8xa".
        if (b.length < 10 || b[0] != 'G' || b[1] != 'I' || b[2] != 'F' || b[3] != '8') {
            return null;
        }
        return new long[] {uint16le(b, 6), uint16le(b, 8)};
    }

    static long uint32be(byte[] b, int offset) {
        return ((long) (b[offset] & 0xFF) << 24)
                | ((b[offset + 1] & 0xFF) << 16)
                | ((b[offset + 2] & 0xFF) << 8)
                | (b[offset + 3] & 0xFF);
    }

    static int uint16be(byte[] b, int offset) {
        return ((b[offset] & 0xFF) << 8) | (b[offset + 1] & 0xFF);
    }

    static int uint16le(byte[] b, int offset) {
        return (b[offset] & 0xFF) | ((b[offset + 1] & 0xFF) << 8);
    }

    static long uint24le(byte[] b, int offset) {
        return (b[offset] & 0xFF) | ((long) (b[offset + 1] & 0xFF) << 8) | ((long) (b[offset + 2] & 0xFF) << 16);
    }
}
