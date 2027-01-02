package com.myportfy.moderation.application;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Ocultação automática só em caso extremo. Nasce em modo sombra
 * ({@code autoHideEnabled=false}): mede e registra o que teria sido
 * ocultado, sem esconder nada, até calibrar com decisões reais.
 * Ativar exige todas as condições juntas: motivo grave, score acima
 * do limiar, mínimo de denunciantes distintos confiáveis e
 * velocidade alta de denúncias.
 */
@ConfigurationProperties("moderation")
public record ModerationProperties(
        boolean autoHideEnabled,
        double autoHideScoreThreshold,
        int autoHideMinTrustedReporters,
        int autoHideVelocityPerHour) {

    public ModerationProperties {
        if (autoHideScoreThreshold <= 0) autoHideScoreThreshold = 20;
        if (autoHideMinTrustedReporters <= 0) autoHideMinTrustedReporters = 5;
        if (autoHideVelocityPerHour <= 0) autoHideVelocityPerHour = 10;
    }
}
