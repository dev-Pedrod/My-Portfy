package com.myportfy.notification.api.controller;

import com.myportfy.engagement.api.response.CursorPage;
import com.myportfy.notification.api.response.NotificationResponse;
import com.myportfy.notification.api.response.UnreadCount;
import com.myportfy.notification.application.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/notifications")
public class NotificationController {
    private final NotificationService service;

    public NotificationController(NotificationService s) {
        service = s;
    }

    @GetMapping
    public ResponseEntity<CursorPage<NotificationResponse>> list(
            @RequestParam(required = false) String cursor, @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(service.list(cursor, limit));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<UnreadCount> unread() {
        return ResponseEntity.ok(service.unreadCount());
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Void> read(@PathVariable String id) {
        service.markRead(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/read-all")
    public ResponseEntity<Void> readAll() {
        service.markAllRead();
        return ResponseEntity.noContent().build();
    }
}
