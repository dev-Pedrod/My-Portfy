package com.myportfy.services;

import com.myportfy.domain.User;
import com.myportfy.dto.PasswordDto;
import com.myportfy.dto.UserPrincipal;
import com.myportfy.dto.user.ChangePasswordDto;
import com.myportfy.dto.user.UserGetDto;
import com.myportfy.dto.user.UserMeUpdateDto;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.awt.image.BufferedImage;
import java.util.List;

public interface IUserService extends IGenericService<User, UserGetDto>, UserDetailsService {
    List<User> findByName(String name);
    User findByEmailIgnoreCase(String email);
    List<User> findByUsername(String username);
    UserPrincipal currentUserLoggedIn();
    void isCurrentUserLoggedIn(Long id);
    void updatePassword(PasswordDto passwordUpdate);
    /** Edita o perfil do usuário logado (username/e-mail imutáveis). */
    User updateCurrentUserProfile(UserMeUpdateDto object);
    /** Troca a senha do usuário logado conferindo a senha atual. */
    void changeCurrentUserPassword(ChangePasswordDto object);
    void enableUser(Long id);
    void resetPassword(PasswordDto passwordUpdate, User user);
    void uploadProfilePicture(BufferedImage jpgImage, String fileName, User user);
    void deleteProfilePicture(User user);
    void reactivateUser(String email);
}
