package com.myportfy.identity.api;

import com.myportfy.identity.api.UserProfileDtos.ActivityPage;
import com.myportfy.identity.api.UserProfileDtos.ProfilePostPage;
import com.myportfy.identity.api.UserProfileDtos.UserProfileDto;
import com.myportfy.identity.application.UserProfileService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Perfil público social: leitura sem login, mas as respostas
 * carregam estado de quem olha (seguido/silenciado/bloqueado por
 * mim), então o cache HTTP é privado e nunca compartilhado.
 */
@RestController
@RequestMapping("/users/{username}")
public class UserProfileController {

    private final UserProfileService profiles;

    public UserProfileController(UserProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping("/profile")
    public ResponseEntity<UserProfileDto> profile(
            @PathVariable String username) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(profiles.profile(username));
    }

    @GetMapping("/posts")
    public ResponseEntity<ProfilePostPage> posts(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(profiles.posts(username, cursor, size));
    }

    @GetMapping("/activity")
    public ResponseEntity<ActivityPage> activity(
            @PathVariable String username,
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(profiles.activity(username, cursor, size));
    }
}
