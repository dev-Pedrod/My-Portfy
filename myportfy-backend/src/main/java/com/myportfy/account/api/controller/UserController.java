package com.myportfy.account.api.controller;

import com.myportfy.account.api.request.ChangePasswordRequest;
import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.account.api.request.UserCreateRequest;
import com.myportfy.account.api.request.UserMeUpdateRequest;
import com.myportfy.account.api.response.UserMapper;
import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.application.ChangePassword;
import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.ManageProfilePicture;
import com.myportfy.account.application.SearchUsers;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.media.application.ImageConversion;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;
    private final ConfirmationTokenService tokenService;
    private final CurrentUserProvider currentUser;
    private final SearchUsers searchUsers;
    private final ManageProfilePicture profilePicture;
    private final ChangePassword changePassword;

    public UserController(
            UserService userService,
            ConfirmationTokenService tokenService,
            CurrentUserProvider currentUser,
            SearchUsers searchUsers,
            ManageProfilePicture profilePicture,
            ChangePassword changePassword) {
        this.currentUser = currentUser;
        this.userService = userService;
        this.tokenService = tokenService;
        this.searchUsers = searchUsers;
        this.profilePicture = profilePicture;
        this.changePassword = changePassword;
    }
    /** Dados da conta do usuário logado (Perfil/Configurações). */
    @GetMapping("/me")
    public ResponseEntity<UserMeResponse> getMe() {
        return ResponseEntity.ok(userService.me());
    }

    /** Edita o próprio perfil; username e e-mail são imutáveis aqui. */
    @PutMapping("/me")
    public ResponseEntity<UserMeResponse> updateMe(@Valid @RequestBody UserMeUpdateRequest object) {
        return ResponseEntity.ok(UserMeResponse.from(userService.updateCurrentUserProfile(object)));
    }

    /** Troca a própria senha conferindo a atual (401 se errada, 422 se inválida). */
    @PutMapping("/me/password")
    public ResponseEntity<Void> changeMyPassword(@Valid @RequestBody ChangePasswordRequest object) {
        changePassword.changeCurrent(object);
        return ResponseEntity.noContent().build();
    }

    /** Sugestões de @menção: prefixo de username ou trecho do nome. */
    @GetMapping("/suggestions")
    public ResponseEntity<List<UserSuggestionResponse>> suggestions(@RequestParam(defaultValue = "") String q) {
        return ResponseEntity.ok(searchUsers.suggestions(q));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Object> getById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.getById(id));
    }

    /**
     * 201 com Location do novo usuário e corpo
     * {@code {"emailConfirmationSent": bool}}: false quando o e-mail de
     * confirmação falhou ou o provedor não entrega a qualquer
     * destinatário (ex.: remetente de teste do Resend) — a conta é
     * criada mesmo assim e o front avisa em vez de prometer o e-mail.
     */
    @PostMapping
    public ResponseEntity<Map<String, Boolean>> createUser(@Valid @RequestBody UserCreateRequest object) {
        User user = UserMapper.toEntity(object);
        boolean emailConfirmationSent = userService.create(user);
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                        .path("/{id}")
                        .buildAndExpand(user.getId())
                        .toUri())
                .body(Map.of("emailConfirmationSent", emailConfirmationSent));
    }

    @PutMapping("/update-password")
    public ResponseEntity<String> confirmUpdatePassword(
            @RequestParam("token") String token, @Valid @RequestBody PasswordRequest password) {
        tokenService.validateAndConfirmUpdatePassword(token, password);
        return ResponseEntity.ok("Password changed successfully!");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        userService.isCurrentUserLoggedIn(id);
        userService.delete(id);
        return ResponseEntity.noContent().build();
    }

    /** Busca por prefixo do nome: página com teto de 20, só DTO público. */
    @GetMapping("/by-name/{name}")
    public ResponseEntity<Page<UserResponse>> getByName(@PathVariable String name, Pageable pageable) {
        return ResponseEntity.ok(searchUsers.findByName(name, pageable));
    }

    /** Busca por prefixo do username: página com teto de 20, só DTO público. */
    @GetMapping("/by-username/{username}")
    public ResponseEntity<Page<UserResponse>> getByUsername(@PathVariable String username, Pageable pageable) {
        return ResponseEntity.ok(searchUsers.findByUsername(username, pageable));
    }

    @GetMapping("/confirm-account")
    public ResponseEntity<String> confirmAccount(@RequestParam("token") String token) {
        tokenService.validateAndConfirmAccount(token);
        return ResponseEntity.ok("Confirmed!");
    }

    @PutMapping("/reset-password")
    public ResponseEntity<String> confirmResetPassword(
            @RequestParam("token") String token, @Valid @RequestBody PasswordRequest password) {
        tokenService.validateAndConfirmResetPassword(token, password);
        return ResponseEntity.ok("Password changed successfully!");
    }

    /** Troca a foto de perfil; devolve a URL nova para o front atualizar sem relogar. */
    @PostMapping("/picture")
    public ResponseEntity<Map<String, String>> uploadProfilePicture(
            @RequestParam(name = "file") MultipartFile multipartFile) {
        User user = userService.findById(currentUser.id());
        String fileName = "USER-" + UUID.randomUUID();
        URI uri = profilePicture.upload(
                ImageConversion.resize(
                        ImageConversion.cropSquare(ImageConversion.getJpgImageFromFile(multipartFile)), 612),
                fileName,
                user);
        return ResponseEntity.created(uri).body(Map.of("profilePictureURL", uri.toString()));
    }

    @GetMapping("/reactivate-user")
    public ResponseEntity<String> reactivateUser(@RequestParam("token") String token) {
        tokenService.validateAndReactivateUser(token);
        return ResponseEntity.ok("Sua conta foi reativada com sucesso!");
    }

    @DeleteMapping("/delete-profile-picture")
    public ResponseEntity<Void> deleteProfilePicture() {
        profilePicture.delete(userService.findById(currentUser.id()));
        return ResponseEntity.noContent().build();
    }
}
