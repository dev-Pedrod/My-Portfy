package com.myportfy.email.infrastructure;

/** Template HTML do resumo de notificações. */
public final class NotificationDigestHtml {

    private NotificationDigestHtml() {}

    public record DigestItem(String text, String url) {}

    /**
     * E-mail de notificações não vistas, na identidade menta/navy do
     * projeto. Layout em tabelas com estilo inline (clientes de e-mail
     * ignoram CSS externo), largura máxima de 580px e botão grande o
     * bastante para toque no celular. É também o fallback quando o
     * template editável do Brevo não está configurado ou é rejeitado.
     */
    public static String buildNotificationDigest(
            String recipientName, java.util.List<DigestItem> items, String notificationsUrl) {
        StringBuilder rows = new StringBuilder();
        for (DigestItem item : items) {
            rows.append("<tr><td style=\"padding:14px 18px;background:#ffffff;"
                            + "border:1px solid #e3e8e5;border-radius:14px\">"
                            + "<p style=\"margin:0;font-size:16px;line-height:23px;color:#101522\">")
                    .append(escape(item.text()))
                    .append("</p>");
            if (item.url() != null && !item.url().isBlank()) {
                rows.append("<p style=\"margin:8px 0 0\">" + "<a href=\"")
                        .append(escape(item.url()))
                        .append("\" style=\"font-size:14px;font-weight:700;"
                                + "color:#0E7A4F;text-decoration:none\">Ver no My-Portfy &rarr;</a></p>");
            }
            rows.append("</td></tr><tr><td height=\"10\"></td></tr>");
        }
        String name = recipientName == null || recipientName.isBlank() ? "" : " " + escape(recipientName.trim());
        return "<div style=\"background:#FCFCFC;padding:28px 12px;"
                + "font-family:'Open Sans',Helvetica,Arial,sans-serif\">"
                + "<table role=\"presentation\" align=\"center\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" "
                + "style=\"border-collapse:collapse;max-width:580px;width:100%\">"
                + "<tr><td style=\"background:#101522;border-radius:18px 18px 0 0;padding:26px 28px\">"
                + "<p style=\"margin:0;font-family:Montserrat,Helvetica,Arial,sans-serif;"
                + "font-size:24px;font-weight:800;color:#ffffff\">My<span style=\"color:#5CEBAE\">-</span>Portfy</p>"
                + "<p style=\"margin:8px 0 0;font-size:15px;line-height:21px;color:#d7dee8\">"
                + "Você tem novidades esperando por você.</p></td></tr>"
                + "<tr><td height=\"6\" style=\"background:#A0F3D0\"></td></tr>"
                + "<tr><td style=\"padding:26px 4px 4px\">"
                + "<p style=\"margin:0 0 6px;font-size:18px;font-weight:700;color:#101522\">Olá" + name + ",</p>"
                + "<p style=\"margin:0 0 18px;font-size:15px;line-height:22px;color:#2F2E41\">"
                + "Enquanto você estava fora, isto aconteceu na comunidade:</p>"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" "
                + "style=\"border-collapse:separate\">" + rows + "</table>"
                + "<table role=\"presentation\" align=\"center\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" "
                + "style=\"border-collapse:collapse;margin:14px auto 6px\"><tr>"
                + "<td style=\"background:#101522;border-radius:999px\">"
                + "<a href=\"" + escape(notificationsUrl) + "\" style=\"display:inline-block;"
                + "padding:14px 30px;font-size:16px;font-weight:700;color:#A0F3D0;"
                + "text-decoration:none\">Ver minhas notificações</a></td></tr></table>"
                + "<p style=\"margin:16px 0 0;text-align:center;font-size:13px;line-height:18px;color:#6b7280\">"
                + "Você recebe este e-mail porque tem notificações não vistas no My-Portfy.</p>"
                + "</td></tr></table></div>";
    }

    private static String escape(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
