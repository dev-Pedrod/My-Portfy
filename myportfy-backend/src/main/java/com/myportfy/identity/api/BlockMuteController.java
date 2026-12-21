package com.myportfy.identity.api;

import com.myportfy.identity.api.BlockMuteDtos.BlockMutePage;
import com.myportfy.identity.api.BlockMuteDtos.BlockState;
import com.myportfy.identity.api.BlockMuteDtos.MuteRequest;
import com.myportfy.identity.api.BlockMuteDtos.MuteState;
import com.myportfy.identity.application.BlockMuteService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Bloquear/silenciar (autenticado, rate limit por
 * conta) e listas próprias das configurações. Listas são privadas:
 * cache HTTP privado e curto, nunca compartilhado.
 */
@RestController
public class BlockMuteController {

    private final BlockMuteService blockMutes;

    public BlockMuteController(BlockMuteService blockMutes) {
        this.blockMutes = blockMutes;
    }

    @PutMapping("/users/{username}/mute")
    public ResponseEntity<MuteState> mute(
            @PathVariable String username,
            @RequestBody(required = false) MuteRequest request) {
        return ResponseEntity.ok(blockMutes.mute(
                username, request == null ? null : request.duration()));
    }

    @DeleteMapping("/users/{username}/mute")
    public ResponseEntity<MuteState> unmute(@PathVariable String username) {
        return ResponseEntity.ok(blockMutes.unmute(username));
    }

    @PutMapping("/users/{username}/block")
    public ResponseEntity<BlockState> block(@PathVariable String username) {
        return ResponseEntity.ok(blockMutes.block(username));
    }

    @DeleteMapping("/users/{username}/block")
    public ResponseEntity<BlockState> unblock(@PathVariable String username) {
        return ResponseEntity.ok(blockMutes.unblock(username));
    }

    @GetMapping("/users/me/muted")
    public ResponseEntity<BlockMutePage> muted(
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(blockMutes.muted(cursor, size));
    }

    @GetMapping("/users/me/blocked")
    public ResponseEntity<BlockMutePage> blocked(
            @RequestParam(required = false) String cursor,
            @RequestParam(required = false) Integer size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(blockMutes.blocked(cursor, size));
    }
}
