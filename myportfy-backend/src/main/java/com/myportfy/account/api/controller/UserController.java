package com.myportfy.account.api.controller;

import com.myportfy.account.api.request.ChangePasswordRequest;
import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.account.api.request.UserCreateRequest;
import com.myportfy.account.api.request.UserMeUpdateRequest;
import com.myportfy.account.api.response.UserMapper;
import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.api.response.UsernameAvailabilityResponse;
import com.myportfy.account.application.ChangePassword;
import com.myportfy.account.application.CheckUsernameAvailability;
import com.myportfy.account.application.ConfirmationTokenService;
import com.myportfy.account.application.ManageProfilePicture;
import com.myportfy.account.application.SearchUsers;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.AuthSessionService;
import com.myportfy.authentication.application.CaptchaGate;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.shared.domain.ConfirmationTokenException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
    private final AuthSessionService authSessions;
    private final CheckUsernameAvailability usernameAvailability;
    private final CaptchaGate captchaGate;

    public UserController(
            UserService userService,
            ConfirmationTokenService tokenService,
            CurrentUserProvider currentUser,
            SearchUsers searchUsers,
            ManageProfilePicture profilePicture,
            ChangePassword changePassword,
            AuthSessionService authSessions,
            CheckUsernameAvailability usernameAvailability,
            CaptchaGate captchaGate) {
        this.currentUser = currentUser;
        this.userService = userService;
        this.tokenService = tokenService;
        this.searchUsers = searchUsers;
        this.profilePicture = profilePicture;
        this.changePassword = changePassword;
        this.authSessions = authSessions;
        this.usernameAvailability = usernameAvailability;
        this.captchaGate = captchaGate;
    }

    /**
     * Disponibilidade de username para o cadastro (#588): público,
     * responde só o booleano — formato inválido, reservado e ocupado
     * são a mesma resposta. Nunca haverá o equivalente para e-mail.
     */
    @GetMapping("/username-availability")
    public ResponseEntity<UsernameAvailabilityResponse> usernameAvailability(
            @RequestParam("username") String username) {
        return ResponseEntity.ok(usernameAvailability.check(username));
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
    public ResponseEntity<Object> getById(@PathVariable String id) {
        return ResponseEntity.ok(userService.getById(userService.resolveUserId(id)));
    }

    /**
     * 201 com Location do novo usuário e corpo
     * {@code {"emailConfirmationSent": bool}}: false quando o e-mail de
     * confirmação falhou ou o provedor não entrega a qualquer
     * destinatário (ex.: remetente de teste do Resend) — a conta é
     * criada mesmo assim e o front avisa em vez de prometer o e-mail.
     */
    @PostMapping
    public ResponseEntity<Map<String, Boolean>> createUser(
            @Valid @RequestBody UserCreateRequest object, HttpServletRequest request) {
        // Desafio anti-robô (#880) antes de qualquer efeito: sem
        // token válido verificado no servidor, nenhuma conta nasce.
        captchaGate.requireValid(object.getTurnstileToken(), request);
        User user = UserMapper.toEntity(object);
        boolean emailConfirmationSent = userService.create(user);
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                        .path("/{id}")
                        .buildAndExpand(user.getPublicId())
                        .toUri())
                .body(Map.of("emailConfirmationSent", emailConfirmationSent));
    }

    @DeleteMapping("/{publicId}")
    public ResponseEntity<Void> deleteUser(@PathVariable String publicId) {
        Long userId = userService.resolveUserId(publicId);
        userService.isCurrentUserLoggedIn(userId);
        userService.delete(userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/confirm-account")
    public ResponseEntity<String> confirmAccount(@RequestParam("token") String token, HttpServletResponse response) {
        User confirmed = tokenService.validateAndConfirmAccount(token);
        refreshSessionIfSameUser(confirmed, response);
        return ResponseEntity.ok("Confirmed!");
    }

    /**
     * Retorno do link de reativacao (#763): valida o token de uso
     * unico e limpa o disabledAt. As sessoes revogadas na exclusao
     * nao voltam — a pessoa entra de novo com a senha.
     */
    @GetMapping("/reactivate-user")
    public ResponseEntity<Void> reactivateUser(@RequestParam(value = "token", required = false) String token) {
        if (token == null || token.isBlank()) {
            // Sem o parâmetro, o Spring lançaria MissingServletRequestParameter
            // e o handler genérico responderia 500 (#763): token ausente é
            // token inválido, 400 como os demais erros de token.
            throw new ConfirmationTokenException("Token de reativação ausente.");
        }
        tokenService.validateAndReactivateUser(token);
        // 200 sem corpo (#926): quem chama decide pelo status — o
        // texto fixo não era lido por ninguém.
        return ResponseEntity.ok().build();
    }

    /**
     * Quem clica no link de confirmação com a própria sessão aberta
     * ganha um access token novo na resposta: a flag de confirmação
     * viaja no token (#600), e sem a troca a leitura continuaria
     * barrada até o próximo refresh mesmo com a conta confirmada.
     */
    private void refreshSessionIfSameUser(User confirmed, HttpServletResponse response) {
        Long sessionUserId = currentUser.id();
        if (sessionUserId != null && sessionUserId.equals(confirmed.getId())) {
            UserPrincipal principal = (UserPrincipal) userService.loadUserByUsername(confirmed.getUsername());
            authSessions.addAuthCookie(response, authSessions.issueAccessToken(principal));
        }
    }

    @PutMapping("/reset-password")
    public ResponseEntity<Void> confirmResetPassword(
            @RequestParam("token") String token, @Valid @RequestBody PasswordRequest password) {
        tokenService.validateAndConfirmResetPassword(token, password);
        // 200 sem corpo (#926): quem chama decide pelo status — o
        // texto fixo não era lido por ninguém.
        return ResponseEntity.ok().build();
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

    @DeleteMapping("/delete-profile-picture")
    public ResponseEntity<Void> deleteProfilePicture() {
        profilePicture.delete(userService.findById(currentUser.id()));
        return ResponseEntity.noContent().build();
    }
}
