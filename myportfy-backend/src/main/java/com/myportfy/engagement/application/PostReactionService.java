package com.myportfy.engagement.application;
import com.myportfy.identity.application.ConfirmedUser;
import com.myportfy.content.domain.Post;
import com.myportfy.engagement.domain.PostReaction;
import com.myportfy.identity.domain.User;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.domain.PostReactedEvent;
import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.identity.api.UserMapper;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.infrastructure.PostReactionRepository;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import com.myportfy.shared.api.Cursor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.List;
@Service
public class PostReactionService {
 private final PostRepository posts; private final PostReactionRepository reactions;
 private final ConfirmedUser confirmedUser; private final ApplicationEventPublisher events;
 private final DistributedCache cache;
 public PostReactionService(PostRepository p,PostReactionRepository r,ConfirmedUser c,ApplicationEventPublisher e,DistributedCache cache){posts=p;reactions=r;confirmedUser=c;events=e;this.cache=cache;}
 private ReactionType parse(String type){
  if(type==null||type.isBlank()) return ReactionType.LIGHTNING;
  try{return ReactionType.valueOf(type.trim().toUpperCase());}
  catch(IllegalArgumentException e){throw InteractionException.unprocessable("INVALID_REACTION_TYPE","Tipo de reação inválido.");}
 }
 private Post post(Long id){return posts.findById(id).orElseThrow(()->InteractionException.notFound("POST_NOT_FOUND","Nenhuma postagem encontrada..."));}
 @Transactional
 public ReactionResponse react(Long postId,String typeRaw){
  ReactionType type=parse(typeRaw); User user=confirmedUser.require(); Post post=post(postId);
  var existing=reactions.findByPostIdAndUserId(postId,user.getId());
  if(existing.isEmpty()){
   reactions.saveAndFlush(new PostReaction(post,user,type));
   posts.addReactionCount(postId,1);
   // Contador exibido no feed público mudou: invalida a página base.
   cache.evictByPrefix("content:feed:public:");
   events.publishEvent(new PostReactedEvent(postId,user.getId(),post.getAuthor().getId(),type,Instant.now()));
  } else if(existing.get().getType()!=type){
   // Um tipo por usuário: trocar substitui, contador não muda, sem nova notificação.
   existing.get().setType(type);
   reactions.saveAndFlush(existing.get());
  }
  return new ReactionResponse(postId,count(postId),true,type);
 }
 @Transactional
 public ReactionResponse unreact(Long postId,String typeRaw){
  ReactionType type=parse(typeRaw); User user=confirmedUser.require(); post(postId);
  var existing=reactions.findByPostIdAndUserId(postId,user.getId());
  if(existing.isPresent()){
   type=existing.get().getType();
   reactions.delete(existing.get()); reactions.flush();
   posts.addReactionCount(postId,-1);
   cache.evictByPrefix("content:feed:public:");
  }
  return new ReactionResponse(postId,count(postId),false,type);
 }
 private int count(Long postId){Integer c=posts.reactionCount(postId);return c==null?0:c;}
 @Transactional(readOnly=true)
 public CursorPage<ReactionUserDto> list(Long postId,String cursorRaw,Integer limit){
  post(postId); Cursor cursor=Cursor.decodeDesc(cursorRaw); int size=Cursor.clampLimit(limit);
  List<PostReaction> rows=reactions.findPage(postId,cursor.createdAt(),cursor.id(),PageRequest.of(0,size+1));
  boolean more=rows.size()>size; if(more) rows=rows.subList(0,size);
  String next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  return new CursorPage<>(rows.stream().map(r->new ReactionUserDto(UserMapper.toDto(r.getUser()),r.getType(),r.getCreatedAt())).toList(),next);
 }
}
