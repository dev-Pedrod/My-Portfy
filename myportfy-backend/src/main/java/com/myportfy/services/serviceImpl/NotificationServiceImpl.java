package com.myportfy.services.serviceImpl;
import com.myportfy.domain.Notification;
import com.myportfy.dto.interaction.InteractionDtos.*;
import com.myportfy.mappers.UserMapper;
import com.myportfy.repositories.NotificationRepository;
import com.myportfy.security.CurrentUserProvider;
import com.myportfy.services.INotificationService;
import com.myportfy.services.exceptions.InteractionException;
import com.myportfy.utils.Cursor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
@Service
public class NotificationServiceImpl implements INotificationService {
 private final NotificationRepository notifications; private final CurrentUserProvider currentUser;
 public NotificationServiceImpl(NotificationRepository n,CurrentUserProvider c){notifications=n;currentUser=c;}
 private Long me(){Long id=currentUser.id(); if(id==null) throw new InteractionException(HttpStatus.UNAUTHORIZED,"UNAUTHORIZED","Você precisa estar logado."); return id;}
 @Override @Transactional(readOnly=true)
 public CursorPage<NotificationDto> list(String cursorRaw,Integer limit){
  Cursor cursor=Cursor.decode(cursorRaw); int size=Cursor.clampLimit(limit);
  List<Notification> rows=notifications.findPage(me(),cursor==null?null:cursor.createdAt(),cursor==null?null:cursor.id(),PageRequest.of(0,size+1));
  boolean more=rows.size()>size; if(more) rows=new ArrayList<>(rows.subList(0,size));
  String next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  return new CursorPage<>(rows.stream().map(n->new NotificationDto(n.getId(),n.getType(),UserMapper.toDto(n.getActor()),n.getActorCount(),n.getPost().getId(),n.getPost().getTitle(),n.getComment()==null?null:n.getComment().getId(),n.getReadAt()!=null,n.getCreatedAt())).toList(),next);
 }
 @Override @Transactional(readOnly=true) public UnreadCount unreadCount(){return new UnreadCount(notifications.countByRecipientIdAndReadAtIsNull(me()));}
 @Override @Transactional public void markRead(Long id){
  Notification n=notifications.findByIdAndRecipientId(id,me()).orElseThrow(()->InteractionException.notFound("NOTIFICATION_NOT_FOUND","Notificação não encontrada."));
  if(n.getReadAt()==null){n.setReadAt(Instant.now()); notifications.saveAndFlush(n);}
 }
 @Override @Transactional public void markAllRead(){notifications.markAllRead(me(),Instant.now());}
}
