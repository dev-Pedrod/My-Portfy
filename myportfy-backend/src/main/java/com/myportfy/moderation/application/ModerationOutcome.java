package com.myportfy.moderation.application;

/**
 * Desfecho comunicado ao autor na notificação de moderação. Vive no
 * groupKey da notificação (MODERATION:caso:DESFECHO) para o sino e o
 * e-mail dizerem exatamente o que aconteceu: antes da #1223 a remoção
 * reusava o grupo da ocultação e o e-mail falava em "ocultado ou
 * restaurado" também quando o conteúdo tinha sido removido.
 */
public enum ModerationOutcome {
    HIDDEN,
    RESTORED,
    REMOVED
}
