package com.myportfy.services;

import com.myportfy.domain.User;
import com.myportfy.dto.PasswordDto;
import com.myportfy.dto.user.ChangePasswordDto;
import com.myportfy.dto.user.UserGetDto;
import com.myportfy.dto.user.UserMeUpdateDto;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.awt.image.BufferedImage;
import java.net.URI;
import java.util.List;

public interface IUserService extends UserDetailsService {
    org.springframework.data.domain.Page<UserGetDto> findAll(
            org.springframework.data.domain.Pageable pageable);
    User findById(Long id);
    User update(User object);
    void delete(Long id);
    /**
     * Cadastra o usuário e tenta enviar o e-mail de confirmação.
     * Retorna {@code true} só se o envio não falhou E o provedor
     * consegue entregar a qualquer destinatário (remetente de teste do
     * Resend, por exemplo, só entrega ao dono da conta). Falha de
     * e-mail nunca derruba o cadastro já salvo.
     */
    boolean create(User object);
    List<User> findByName(String name);
    User findByEmailIgnoreCase(String email);
    List<User> findByUsername(String username);
    void isCurrentUserLoggedIn(Long id);
    void updatePassword(PasswordDto passwordUpdate);
    /** Edita o perfil do usuário logado (username/e-mail imutáveis). */
    User updateCurrentUserProfile(UserMeUpdateDto object);
    /** Troca a senha do usuário logado conferindo a senha atual. */
    void changeCurrentUserPassword(ChangePasswordDto object);
    void enableUser(Long id);
    void resetPassword(PasswordDto passwordUpdate, User user);
    /** Envia a foto de perfil e retorna a URL pública salva. */
    URI uploadProfilePicture(BufferedImage jpgImage, String fileName, User user);
    void deleteProfilePicture(User user);
    void reactivateUser(String email);
}
