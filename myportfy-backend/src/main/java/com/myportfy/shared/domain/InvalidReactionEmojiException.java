package com.myportfy.shared.domain;

import org.springframework.http.HttpStatus;

/**
 * Emoji de reação fora do formato aceito (#855): a reação é um único
 * grafema emoji válido (RGI), canonizado com VS16 — qualquer outra
 * coisa (texto, mais de um grafema, símbolo solto, acima de 32 bytes)
 * é 422 {@code REACTION_EMOJI_INVALID}. No lote o item inválido não
 * chega a esta exceção: ele é descartado por item, como os demais
 * itens inválidos do desenho do lote (#787).
 */
public class InvalidReactionEmojiException extends DomainException {

    public InvalidReactionEmojiException() {
        super(HttpStatus.UNPROCESSABLE_ENTITY, "REACTION_EMOJI_INVALID", "A reação precisa ser um único emoji válido.");
    }
}
