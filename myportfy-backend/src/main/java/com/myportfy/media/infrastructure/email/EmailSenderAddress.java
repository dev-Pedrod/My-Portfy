package com.myportfy.media.infrastructure.email;

import org.springframework.util.StringUtils;

/**
 * Remetente configurado ({@code EMAIL_FROM}), compartilhado pelos
 * provedores de API: aceita {@code "Nome <email>"} ou só o e-mail
 * (nome padrão My-Portfy).
 */
public record EmailSenderAddress(String name, String email) {

    public static final String DEFAULT_NAME = "My-Portfy";

    /** Domínio de teste do Resend: só entrega ao dono da conta. */
    private static final String TEST_DOMAIN_SENDER = "onboarding@resend.dev";

    /**
     * Parse de EMAIL_FROM. Retorna null quando não há um e-mail válido
     * no valor.
     */
    public static EmailSenderAddress parse(String from) {
        if (!StringUtils.hasText(from)) {
            return null;
        }
        String value = from.trim();
        String name = DEFAULT_NAME;
        String email = value;
        int open = value.indexOf('<');
        int close = value.indexOf('>', open + 1);
        if (open >= 0 && close > open) {
            String parsedName = value.substring(0, open).trim()
                    .replaceAll("^\"|\"$", "").trim();
            if (StringUtils.hasText(parsedName)) {
                name = parsedName;
            }
            email = value.substring(open + 1, close).trim();
        }
        if (!isValidEmail(email)) {
            return null;
        }
        return new EmailSenderAddress(name, email);
    }

    /** True para o remetente de teste, que não entrega a usuários reais. */
    public boolean isTestDomainSender() {
        return email.toLowerCase().contains(TEST_DOMAIN_SENDER);
    }

    /** True quando o valor bruto de EMAIL_FROM é o remetente de teste. */
    public static boolean isTestDomainSender(String from) {
        return from != null && from.toLowerCase().contains(TEST_DOMAIN_SENDER);
    }

    private static boolean isValidEmail(String email) {
        return StringUtils.hasText(email)
                && email.matches("^[^@\\s<>]+@[^@\\s<>]+\\.[^@\\s<>]+$");
    }
}
