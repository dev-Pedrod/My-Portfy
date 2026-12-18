package com.myportfy.services;

import com.myportfy.domain.Email;
import com.myportfy.domain.User;
import com.myportfy.dto.email.EmailDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface IEmailService {
    Email findById(Long id);
    Page<EmailDto> findAll(Pageable pageable);
    void sendPrivateEmail(Email object, User author);
    void sendAccountConfirmation(User user);
    /**
     * True quando o provedor configurado entrega a qualquer
     * destinatário (Brevo com sender verificado, Resend com domínio
     * verificado ou SMTP configurado). False com o remetente de teste
     * do Resend ({@code onboarding@resend.dev}, que só entrega ao dono
     * da conta), remetente inválido ou sem provedor configurado —
     * nesses casos não dá para afirmar que o e-mail de confirmação
     * chegou ao usuário.
     */
    boolean canDeliverToAnyRecipient();
    void sendPasswordUpdateConfirmation(User user);
    void sendResetPassword(User user);
    void sendSystemEmail(Email email);
    void sendSystemEmailUserDisabled(Email email);
    void sendEmailReactivateUser(String email);
}
