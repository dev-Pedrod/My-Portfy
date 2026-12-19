package com.myportfy.notification.application;
import com.myportfy.notification.domain.Notification;
import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.identity.api.UserMapper;
import com.myportfy.notification.infrastructure.NotificationRepository;
import com.myportfy.shared.infrastructure.security.CurrentUserProvider;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.api.Cursor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
@Service
public class NotificationService {
 private final NotificationRepository notifications; private final CurrentUserProvider currentUser;
 public NotificationService(NotificationRepository n,CurrentUserProvider c){notifications=n;currentUser=c;}
 private Long me(){Long id=currentUser.id(); if(id==null) throw new InteractionException(HttpStatus.UNAUTHORIZED,"UNAUTHORIZED","Você precisa estar logado."); return id;}
 @Transactional(readOnly=true)
 public CursorPage<NotificationDto> list(String cursorRaw,Integer limit){
  Cursor cursor=Cursor.decodeDesc(cursorRaw); int size=Cursor.clampLimit(limit);
  List<Notification> rows=notifications.findPage(me(),cursor.createdAt(),cursor.id(),PageRequest.of(0,size+1));
  boolean more=rows.size()>size; if(more) rows=new ArrayList<>(rows.subList(0,size));
  String next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  return new CursorPage<>(rows.stream().map(n->new NotificationDto(n.getId(),n.getType(),UserMapper.toDto(n.getActor()),n.getActorCount(),n.getPost().getId(),n.getPost().getTitle(),n.getComment()==null?null:n.getComment().getId(),n.getReadAt()!=null,n.getCreatedAt())).toList(),next);
 }
 @Transactional(readOnly=true) public UnreadCount unreadCount(){return new UnreadCount(notifications.countByRecipientIdAndReadAtIsNull(me()));}
 @Transactional public void markRead(Long id){
  Notification n=notifications.findByIdAndRecipientId(id,me()).orElseThrow(()->InteractionException.notFound("NOTIFICATION_NOT_FOUND","Notificação não encontrada."));
  if(n.getReadAt()==null){n.setReadAt(Instant.now()); notifications.saveAndFlush(n);}
 }
 @Transactional public void markAllRead(){notifications.markAllRead(me(),Instant.now());}
}
