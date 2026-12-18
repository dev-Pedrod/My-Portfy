package com.myportfy.controllers;
import com.myportfy.dto.interaction.InteractionDtos.*;
import com.myportfy.services.INotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/notifications")
public class NotificationController {
 private final INotificationService service;
 public NotificationController(INotificationService s){service=s;}
 @GetMapping public ResponseEntity<CursorPage<NotificationDto>> list(@RequestParam(required=false) String cursor,@RequestParam(required=false) Integer limit){
  return ResponseEntity.ok(service.list(cursor,limit));}
 @GetMapping("/unread-count") public ResponseEntity<UnreadCount> unread(){return ResponseEntity.ok(service.unreadCount());}
 @PostMapping("/{id}/read") public ResponseEntity<Void> read(@PathVariable Long id){service.markRead(id);return ResponseEntity.noContent().build();}
 @PostMapping("/read-all") public ResponseEntity<Void> readAll(){service.markAllRead();return ResponseEntity.noContent().build();}
}
