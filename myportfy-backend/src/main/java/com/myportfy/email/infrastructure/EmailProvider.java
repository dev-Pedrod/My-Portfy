package com.myportfy.email.infrastructure;

/**
 * Um provedor de envio de e-mail (Brevo, Resend, SMTP, ...).
 *
 * <p>Contrato plug-and-play: para adicionar um provedor novo basta criar
 * uma classe {@code @Component} implementando esta interface — o Spring
 * a injeta na lista do {@code EmailService}, que ordena por
 * {@link #priority()} e o {@code EmailDelivery} percorre a escada dos
 * {@link #isConfigured() configurados}, descendo ao próximo em recusa
 * por cota/limite (#861). Nenhum outro arquivo muda
 * (Open/Closed). Ver {@code docs/architecture.md}.
 */
public interface EmailProvider {

    /** Nome curto para logs/diagnóstico (ex.: {@code "brevo"}). */
    String name();

    /**
     * Prioridade de seleção: menor = preferido. Use faixas espaçadas
     * (10, 20, 30...) para caber um provedor novo entre os existentes
     * sem renumerar.
     */
    int priority();

    /**
     * True quando este provedor pode ser selecionado para entregar
     * (credenciais presentes). Vale também para o fallback final:
     * sem a configuração mínima (no SMTP, o host), o provedor fica
     * fora da escada e nem é tentado (#901). Quem diz se a entrega
     * é confiável é {@link #canDeliverToAnyRecipient()}.
     */
    boolean isConfigured();

    /**
     * True quando, selecionado, este provedor entrega a qualquer
     * destinatário — não só ao dono da conta (domínio de teste) nem
     * com remetente inválido/ausente. Alimenta o
     * {@code emailConfirmationSent} honesto do cadastro: o site só
     * promete o e-mail de confirmação quando isto é true e o envio
     * foi despachado (#1188: o envio é assíncrono e a resposta não
     * espera o desfecho dele).
     */
    boolean canDeliverToAnyRecipient();

    /**
     * Entrega a mensagem. Falhas devem ser lançadas (o serviço de
     * domínio traduz para {@code EmailException}); nunca engula um
     * erro de envio, senão o cadastro promete um e-mail que não saiu.
     */
    void send(EmailMessage message) throws Exception;
}
