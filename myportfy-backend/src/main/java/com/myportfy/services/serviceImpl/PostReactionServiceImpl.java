package com.myportfy.services.serviceImpl;
import com.myportfy.domain.*;
import com.myportfy.domain.enums.ReactionType;
import com.myportfy.domain.events.PostReactedEvent;
import com.myportfy.dto.interaction.InteractionDtos.*;
import com.myportfy.mappers.UserMapper;
import com.myportfy.repositories.*;
import com.myportfy.services.IPostReactionService;
import com.myportfy.services.exceptions.InteractionException;
import com.myportfy.utils.Cursor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.List;
@Service
public class PostReactionServiceImpl implements IPostReactionService {
 private final PostRepository posts; private final PostReactionRepository reactions;
 private final ConfirmedUser confirmedUser; private final ApplicationEventPublisher events;
 public PostReactionServiceImpl(PostRepository p,PostReactionRepository r,ConfirmedUser c,ApplicationEventPublisher e){posts=p;reactions=r;confirmedUser=c;events=e;}
 private ReactionType parse(String type){
  if(type==null||type.isBlank()) return ReactionType.LIGHTNING;
  try{return ReactionType.valueOf(type.trim().toUpperCase());}
  catch(IllegalArgumentException e){throw InteractionException.unprocessable("INVALID_REACTION_TYPE","Tipo de reação inválido.");}
 }
 private Post post(Long id){return posts.findById(id).orElseThrow(()->InteractionException.notFound("POST_NOT_FOUND","Nenhuma postagem encontrada..."));}
 @Override @Transactional
 public ReactionResponse react(Long postId,String typeRaw){
  ReactionType type=parse(typeRaw); User user=confirmedUser.require(); Post post=post(postId);
  var existing=reactions.findByPostIdAndUserId(postId,user.getId());
  if(existing.isEmpty()){
   reactions.saveAndFlush(new PostReaction(post,user,type));
   posts.addReactionCount(postId,1);
   events.publishEvent(new PostReactedEvent(postId,user.getId(),post.getAuthor().getId(),type,Instant.now()));
  } else if(existing.get().getType()!=type){
   // Um tipo por usuário: trocar substitui, contador não muda, sem nova notificação.
   existing.get().setType(type);
   reactions.saveAndFlush(existing.get());
  }
  return new ReactionResponse(postId,count(postId),true,type);
 }
 @Override @Transactional
 public ReactionResponse unreact(Long postId,String typeRaw){
  ReactionType type=parse(typeRaw); User user=confirmedUser.require(); post(postId);
  var existing=reactions.findByPostIdAndUserId(postId,user.getId());
  if(existing.isPresent()){
   type=existing.get().getType();
   reactions.delete(existing.get()); reactions.flush();
   posts.addReactionCount(postId,-1);
  }
  return new ReactionResponse(postId,count(postId),false,type);
 }
 private int count(Long postId){Integer c=posts.reactionCount(postId);return c==null?0:c;}
 @Override @Transactional(readOnly=true)
 public CursorPage<ReactionUserDto> list(Long postId,String cursorRaw,Integer limit){
  post(postId); Cursor cursor=Cursor.decode(cursorRaw); int size=Cursor.clampLimit(limit);
  List<PostReaction> rows=reactions.findPage(postId,cursor==null?null:cursor.createdAt(),cursor==null?null:cursor.id(),PageRequest.of(0,size+1));
  boolean more=rows.size()>size; if(more) rows=rows.subList(0,size);
  String next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  return new CursorPage<>(rows.stream().map(r->new ReactionUserDto(UserMapper.toDto(r.getUser()),r.getType(),r.getCreatedAt())).toList(),next);
 }
}
