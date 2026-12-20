package com.myportfy.identity.api;

import com.myportfy.identity.api.UserMapper;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.identity.domain.User;
import com.myportfy.shared.api.DtoDomain;
import com.myportfy.identity.api.PasswordDto;
import com.myportfy.identity.api.ChangePasswordDto;
import com.myportfy.identity.api.UserCreateDto;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.api.UserMeDto;
import com.myportfy.identity.api.UserMeUpdateDto;
import com.myportfy.identity.api.UserUpdateDto;
import com.myportfy.identity.application.ConfirmationTokenService;
import com.myportfy.identity.application.UserService;
import com.myportfy.media.application.ImageUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;
    private final ConfirmationTokenService tokenService;

    private final CurrentUserProvider currentUser;

    public UserController(UserService userService, ConfirmationTokenService tokenService, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.userService = userService;
        this.tokenService = tokenService;
    }
    @GetMapping("")
    public ResponseEntity<Page<? extends DtoDomain>> getAll(Pageable pageable) {
        return ResponseEntity.ok(userService.findAll(pageable));
    }

    /** Dados da conta do usuário logado (Perfil/Configurações). */
    @GetMapping("/me")
    public ResponseEntity<UserMeDto> getMe() {
        return ResponseEntity.ok(userService.me());
    }

    /** Edita o próprio perfil; username e e-mail são imutáveis aqui. */
    @PutMapping("/me")
    public ResponseEntity<UserMeDto> updateMe(@Valid @RequestBody UserMeUpdateDto object) {
        return ResponseEntity.ok(UserMeDto.from(userService.updateCurrentUserProfile(object)));
    }

    /** Troca a própria senha conferindo a atual (401 se errada, 422 se inválida). */
    @PutMapping("/me/password")
    public ResponseEntity<Void> changeMyPassword(@Valid @RequestBody ChangePasswordDto object) {
        userService.changeCurrentUserPassword(object);
        return ResponseEntity.noContent().build();
    }

    /** Sugestões de @menção: prefixo de username ou trecho do nome. */
    @GetMapping("/suggestions")
    public ResponseEntity<List<UserSuggestionDto>> suggestions(
            @RequestParam(defaultValue = "") String q) {
        return ResponseEntity.ok(userService.suggestions(q));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Object> getById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.getByIdDto(id));
    }

    /**
     * 201 com Location do novo usuário e corpo
     * {@code {"emailConfirmationSent": bool}}: false quando o e-mail de
     * confirmação falhou ou o provedor não entrega a qualquer
     * destinatário (ex.: remetente de teste do Resend) — a conta é
     * criada mesmo assim e o front avisa em vez de prometer o e-mail.
     */
    @PostMapping
    public ResponseEntity<Map<String, Boolean>> createUser(@Valid @RequestBody UserCreateDto object) {
        User user = UserMapper.toEntity(object);
        boolean emailConfirmationSent = userService.create(user);
        return ResponseEntity.created(ServletUriComponentsBuilder
                .fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(user.getId())
                .toUri()).body(Map.of("emailConfirmationSent", emailConfirmationSent));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> updateUser(@Valid @RequestBody UserUpdateDto object, @PathVariable Long id) {
        userService.isCurrentUserLoggedIn(id);
        object.setId(id);
        userService.update(UserMapper.toEntity(object));
        return ResponseEntity.ok().build();
    }

    @PutMapping("/update-password")
    public ResponseEntity<String> confirmUpdatePassword(@RequestParam("token") String token,
                                                        @Valid @RequestBody PasswordDto password) {
        tokenService.validateAndConfirmUpdatePassword(token, password);
        return ResponseEntity.ok("Password changed successfully!");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        userService.isCurrentUserLoggedIn(id);
        userService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/by-name/{name}")
    public ResponseEntity<List<UserGetDto>> getByName(@PathVariable String name) {
        return ResponseEntity.ok(userService.findByName(name).stream()
                .map(UserMapper::toDto)
                .collect(Collectors.toList()));
    }

    @GetMapping("/by-email/{email}")
    public ResponseEntity<UserGetDto> getByEmail(@PathVariable String email) {
        return ResponseEntity.ok(UserMapper.toDto(userService.findByEmailIgnoreCase(email)));
    }

    @GetMapping("/by-username/{username}")
    public ResponseEntity<List<UserGetDto>> getByUsername(@PathVariable String username) {
        return ResponseEntity.ok(userService.findByUsername(username).stream()
                .map(UserMapper::toDto)
                .collect(Collectors.toList()));
    }

    @GetMapping("/confirm-account")
    public ResponseEntity<String> confirmAccount(@RequestParam("token") String token) {
        tokenService.validateAndConfirmAccount(token);
        return ResponseEntity.ok("Confirmed!");
    }

    @PutMapping("/reset-password")
    public ResponseEntity<String> confirmResetPassword(@RequestParam("token") String token,
                                                       @Valid @RequestBody PasswordDto password) {
        tokenService.validateAndConfirmResetPassword(token, password);
        return ResponseEntity.ok("Password changed successfully!");
    }

    /** Troca a foto de perfil; devolve a URL nova para o front atualizar sem relogar. */
    @PostMapping("/picture")
    public ResponseEntity<Map<String, String>> uploadProfilePicture(@RequestParam(name = "file") MultipartFile multipartFile) {
        User user = userService.findById(currentUser.id());
        String fileName = "USER-" + UUID.randomUUID();
        URI uri = userService.uploadProfilePicture(
                ImageUtils.resize(
                        ImageUtils.cropSquare(
                                ImageUtils.getJpgImageFromFile(multipartFile)),
                        612), fileName, user);
        return ResponseEntity.created(uri)
                .body(Map.of("profilePictureURL", uri.toString()));
    }

    @GetMapping("/reactivate-user")
    public ResponseEntity<String> reactivateUser(@RequestParam("token") String token) {
        tokenService.validateAndReactivateUser(token);
        return ResponseEntity.ok("Sua conta foi reativada com sucesso!");
    }

    @DeleteMapping("/delete-profile-picture")
    public ResponseEntity<Void> deleteProfilePicture() {
        userService.deleteProfilePicture(userService.findById(currentUser.id()));
        return ResponseEntity.noContent().build();
    }
}
