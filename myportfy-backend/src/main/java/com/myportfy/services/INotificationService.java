package com.myportfy.services;
import com.myportfy.dto.interaction.InteractionDtos.*;
public interface INotificationService {
 CursorPage<NotificationDto> list(String cursor,Integer limit);
 UnreadCount unreadCount();
 void markRead(Long id);
 void markAllRead();
}
