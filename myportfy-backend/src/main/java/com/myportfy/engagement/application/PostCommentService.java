package com.myportfy.engagement.application;
import com.myportfy.identity.application.ConfirmedUser;
import com.myportfy.content.domain.Post;
import com.myportfy.engagement.domain.CommentReaction;
import com.myportfy.engagement.domain.PostComment;
import com.myportfy.identity.domain.User;
import com.myportfy.engagement.domain.ReactionType;
import com.myportfy.engagement.domain.PostCommentedEvent;
import com.myportfy.engagement.api.InteractionDtos.*;
import com.myportfy.identity.api.UserMapper;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.engagement.infrastructure.CommentReactionRepository;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.api.Cursor;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import static com.myportfy.identity.domain.Role.ADMIN;
@Service
public class PostCommentService {
 private static final int FIRST_REPLIES_PER_ROOT=5;
 private final PostRepository posts; private final PostCommentRepository comments;
 private final CommentReactionRepository commentReactions;
 private final ConfirmedUser confirmedUser; private final CurrentUserProvider currentUser;
 private final ApplicationEventPublisher events; private final ImageStorageService imageStorage;
 private final DistributedCache cache;
 public PostCommentService(PostRepository p,PostCommentRepository c,CommentReactionRepository cr,ConfirmedUser cu,CurrentUserProvider cur,ApplicationEventPublisher e,ImageStorageService img,DistributedCache cache){
  posts=p;comments=c;commentReactions=cr;confirmedUser=cu;currentUser=cur;events=e;imageStorage=img;this.cache=cache;}
 private Post post(Long id){return posts.findById(id).orElseThrow(()->InteractionException.notFound("POST_NOT_FOUND","Nenhuma postagem encontrada..."));}
 private PostComment comment(Long postId,Long id){return comments.findByIdAndPostId(id,postId).orElseThrow(()->InteractionException.notFound("COMMENT_NOT_FOUND","Comentário não encontrado."));}
 private String clean(String content,boolean imageOnlyAllowed){
  String value=content==null?"":content.trim();
  if((value.isEmpty()&&!imageOnlyAllowed)||value.length()>2000) throw InteractionException.unprocessable("COMMENT_CONTENT_INVALID","Comentário deve ter entre 1 e 2000 caracteres.");
  return value;
 }
 private String cleanImageUrl(String url){
  if(url==null||url.isBlank()) return null;
  String value=url.trim();
  if(!(value.startsWith("https://")||value.startsWith("http://"))||value.length()>1024)
   throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","Imagem do comentário inválida.");
  return value;
 }
 @Transactional(readOnly=true)
 public CursorPage<CommentDto> roots(Long postId,String cursorRaw,Integer limit,String sort){
  post(postId); int size=Cursor.clampLimit(limit);
  List<PostComment> rows; String next=null;
  if("relevant".equalsIgnoreCase(sort)){
   Double cursorScore=Double.MAX_VALUE; Long cursorId=0L;
   if(cursorRaw!=null&&!cursorRaw.isBlank()){
    try{String[] parts=new String(Base64.getUrlDecoder().decode(cursorRaw),StandardCharsets.UTF_8).split(":");
     cursorScore=Double.parseDouble(parts[0]); cursorId=Long.parseLong(parts[1]);}
    catch(Exception e){throw InteractionException.unprocessable("INVALID_CURSOR","Cursor de paginação inválido.");}
   }
   List<Object[]> ranked=comments.findRootIdsByRelevance(postId,cursorScore,cursorId,PageRequest.of(0,size+1));
   boolean more=ranked.size()>size; if(more) ranked=new ArrayList<>(ranked.subList(0,size));
   rows=byIdsInOrder(ranked.stream().map(r->((Number)r[0]).longValue()).toList());
   if(more&&!ranked.isEmpty()){
    Object[] last=ranked.get(ranked.size()-1);
    double score=last[1]==null?0:((Number)last[1]).doubleValue();
    next=Base64.getUrlEncoder().withoutPadding().encodeToString((score+":"+((Number)last[0]).longValue()).getBytes(StandardCharsets.UTF_8));
   }
  } else {
   Cursor cursor=Cursor.decodeAsc(cursorRaw);
   rows=comments.findRoots(postId,cursor.createdAt(),cursor.id(),PageRequest.of(0,size+1));
   boolean more=rows.size()>size; if(more) rows=new ArrayList<>(rows.subList(0,size));
   next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  }
  // Lote único da página: primeiras respostas de todas as raízes, contadores
  // e minhas reações (raízes + respostas) sem query por raiz nem por nível.
  Map<Long,List<PostComment>> firstByRoot=firstReplies(rows);
  List<Long> pageIds=new ArrayList<>(rows.stream().map(PostComment::getId).toList());
  firstByRoot.values().forEach(first->first.forEach(c->pageIds.add(c.getId())));
  Map<Long,Long> counts=replyCounts(pageIds);
  Map<Long,ReactionType> mine=myReactions(pageIds);
  List<CommentDto> items=rows.stream().map(c->toDto(c,counts.getOrDefault(c.getId(),0L),mine.get(c.getId()),
   toDtos(firstByRoot.getOrDefault(c.getId(),List.of()),counts,mine))).toList();
  return new CursorPage<>(items,next);
 }
 // Primeiras respostas agrupadas por raiz, ordem/limite iguais ao findReplies
 // por raiz (createdAt,id; FIRST_REPLIES_PER_ROOT por raiz), em 2 queries.
 private Map<Long,List<PostComment>> firstReplies(List<PostComment> roots){
  if(roots.isEmpty()) return Map.of();
  List<Long> replyIds=comments.findFirstReplyIds(roots.stream().map(PostComment::getId).toList(),FIRST_REPLIES_PER_ROOT)
   .stream().map(Number::longValue).toList();
  if(replyIds.isEmpty()) return Map.of();
  Map<Long,List<PostComment>> byRoot=new HashMap<>();
  comments.findAllByIdsWithAuthor(replyIds)
   .forEach(c->byRoot.computeIfAbsent(c.getParent().getId(),k->new ArrayList<>()).add(c));
  return byRoot;
 }
 // Entidades com autor na mesma ordem dos ids (ex.: ranking de relevância).
 private List<PostComment> byIdsInOrder(List<Long> ids){
  if(ids.isEmpty()) return List.of();
  Map<Long,PostComment> byId=new HashMap<>();
  comments.findAllByIdsWithAuthor(ids).forEach(c->byId.put(c.getId(),c));
  return ids.stream().map(byId::get).filter(Objects::nonNull).toList();
 }
 private List<CommentDto> withReplies(List<PostComment> rows){
  List<Long> ids=rows.stream().map(PostComment::getId).toList();
  return toDtos(rows,replyCounts(ids),myReactions(ids));
 }
 private List<CommentDto> toDtos(List<PostComment> rows,Map<Long,Long> counts,Map<Long,ReactionType> mine){
  return rows.stream().map(c->toDto(c,counts.getOrDefault(c.getId(),0L),mine.get(c.getId()),List.of())).toList();
 }
 private Map<Long,ReactionType> myReactions(Collection<Long> ids){
  if(ids.isEmpty()||currentUser.id()==null) return Map.of();
  Map<Long,ReactionType> map=new HashMap<>();
  commentReactions.findMyReactions(currentUser.id(),ids)
   .forEach(r->map.put((Long)r[0],(ReactionType)r[1]));
  return map;
 }
 @Transactional(readOnly=true)
 public CursorPage<CommentDto> replies(Long postId,Long commentId,String cursorRaw,Integer limit){
  post(postId); comment(postId,commentId); Cursor cursor=Cursor.decodeAsc(cursorRaw); int size=Cursor.clampLimit(limit);
  List<PostComment> rows=comments.findReplies(commentId,cursor.createdAt(),cursor.id(),PageRequest.of(0,size+1));
  boolean more=rows.size()>size; if(more) rows=new ArrayList<>(rows.subList(0,size));
  String next=more&&!rows.isEmpty()?Cursor.encode(rows.get(rows.size()-1).getCreatedAt(),rows.get(rows.size()-1).getId()):null;
  return new CursorPage<>(withReplies(rows),next);
 }
 private Map<Long,Long> replyCounts(Collection<Long> ids){
  if(ids.isEmpty()) return Map.of();
  Map<Long,Long> map=new HashMap<>();
  comments.countReplies(ids).forEach(r->map.put((Long)r[0],(Long)r[1]));
  return map;
 }
 @Transactional
 public CommentDto create(Long postId,CommentRequest request){
  User author=confirmedUser.require(); Post post=post(postId);
  String imageUrl=cleanImageUrl(request.imageUrl());
  String content=clean(request.content(),imageUrl!=null);
  PostComment parent=null; Long parentAuthorId=null;
  if(request.parentId()!=null){
   parent=comments.findById(request.parentId()).orElseThrow(()->InteractionException.unprocessable("COMMENT_PARENT_INVALID","Comentário pai inválido."));
   if(!parent.getPost().getId().equals(postId)) throw InteractionException.unprocessable("COMMENT_PARENT_INVALID","Comentário pai pertence a outra postagem.");
   parentAuthorId=parent.getAuthor().getId();
  }
  PostComment comment=new PostComment();
  comment.setPost(post); comment.setAuthor(author); comment.setParent(parent);
  // Profundidade infinita nos dados; a UI limita só a indentação visual.
  comment.setDepth(parent==null?0:parent.getDepth()+1);
  comment.setContent(content); comment.setImageUrl(imageUrl);
  comment.setCreatedAt(Instant.now()); comment.setPath("pending");
  comments.saveAndFlush(comment);
  String segment=String.format("%012d",comment.getId());
  comment.setPath(parent==null?segment:parent.getPath()+"."+segment);
  comments.saveAndFlush(comment);
  posts.addCommentCount(postId,1);
  // Contador exibido no feed público mudou: invalida a página base.
  cache.evictByPrefix("content:feed:public:");
  events.publishEvent(new PostCommentedEvent(postId,comment.getId(),author.getId(),post.getAuthor().getId(),parentAuthorId));
  return toDto(comment,0,null,List.of());
 }
 @Transactional
 public CommentDto update(Long postId,Long commentId,CommentUpdateRequest request){
  User author=confirmedUser.require(); post(postId); PostComment comment=comment(postId,commentId);
  if(comment.getDeletedAt()!=null) throw InteractionException.notFound("COMMENT_NOT_FOUND","Comentário não encontrado.");
  if(!comment.getAuthor().getId().equals(author.getId())) throw InteractionException.forbidden("COMMENT_FORBIDDEN","Você só pode editar seus comentários.");
  comment.setContent(clean(request.content(),comment.getImageUrl()!=null)); comment.setEditedAt(Instant.now());
  comments.saveAndFlush(comment);
  return toDto(comment,replyCounts(List.of(commentId)).getOrDefault(commentId,0L),
   myReactions(List.of(commentId)).get(commentId),List.of());
 }
 @Transactional
 public void delete(Long postId,Long commentId){
  User author=confirmedUser.require(); Post post=post(postId); PostComment comment=comment(postId,commentId);
  boolean admin=currentUser.principal()!=null&&currentUser.principal().hasRole(ADMIN);
  boolean postAuthor=post.getAuthor().getId().equals(author.getId());
  if(!admin&&!postAuthor&&!comment.getAuthor().getId().equals(author.getId()))
   throw InteractionException.forbidden("COMMENT_FORBIDDEN","Você só pode apagar seus comentários ou comentários no seu post.");
  if(comment.getDeletedAt()!=null) return;
  comment.setDeletedAt(Instant.now()); comment.setContent(""); comment.setImageUrl(null);
  comments.saveAndFlush(comment);
  posts.addCommentCount(postId,-1);
  cache.evictByPrefix("content:feed:public:");
 }
 private ReactionType parseType(String type){
  if(type==null||type.isBlank()) return ReactionType.LIGHTNING;
  try{return ReactionType.valueOf(type.trim().toUpperCase());}
  catch(IllegalArgumentException e){throw InteractionException.unprocessable("INVALID_REACTION_TYPE","Tipo de reação inválido.");}
 }
 @Transactional
 public CommentReactionResponse react(Long postId,Long commentId,String typeRaw){
  ReactionType type=parseType(typeRaw); User user=confirmedUser.require(); post(postId);
  PostComment comment=comment(postId,commentId);
  if(comment.getDeletedAt()!=null) throw InteractionException.notFound("COMMENT_NOT_FOUND","Comentário não encontrado.");
  var existing=commentReactions.findByCommentIdAndUserId(commentId,user.getId());
  if(existing.isEmpty()){
   commentReactions.saveAndFlush(new CommentReaction(comment,user,type));
   comments.addReactionCount(commentId,1);
  } else if(existing.get().getType()!=type){
   existing.get().setType(type); commentReactions.saveAndFlush(existing.get());
  }
  PostComment fresh=comments.findById(commentId).orElseThrow();
  return new CommentReactionResponse(commentId,fresh.getReactionCount(),true,type);
 }
 @Transactional
 public CommentReactionResponse unreact(Long postId,Long commentId){
  User user=confirmedUser.require(); post(postId); comment(postId,commentId);
  var existing=commentReactions.findByCommentIdAndUserId(commentId,user.getId());
  ReactionType type=existing.map(CommentReaction::getType).orElse(ReactionType.LIGHTNING);
  if(existing.isPresent()){
   commentReactions.delete(existing.get()); commentReactions.flush();
   comments.addReactionCount(commentId,-1);
  }
  PostComment fresh=comments.findById(commentId).orElseThrow();
  return new CommentReactionResponse(commentId,fresh.getReactionCount(),false,type);
 }
 public String uploadImage(MultipartFile file){
  confirmedUser.require();
  if(file==null||file.isEmpty()) throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","Nenhuma imagem enviada.");
  if(file.getSize()>5L*1024*1024) throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","A imagem deve ter no máximo 5MB.");
  String contentType=file.getContentType()==null?"":file.getContentType().toLowerCase();
  if(!Set.of("image/jpeg","image/png","image/webp","image/gif").contains(contentType))
   throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","Formato não suportado. Use JPG, PNG, WebP ou GIF.");
  try{
   byte[] bytes=file.getBytes();
   if(!magicMatches(bytes,contentType))
    throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","Arquivo não é uma imagem válida.");
   // Bytes crus: GIF animado não passa por conversão/compressão no back.
   return imageStorage.uploadFile(new ByteArrayInputStream(bytes),
    "COMMENT-"+UUID.randomUUID(),contentType).toString();
  }catch(InteractionException e){throw e;}
  catch(Exception e){throw InteractionException.unprocessable("COMMENT_IMAGE_INVALID","Não foi possível enviar a imagem.");}
 }
 private boolean magicMatches(byte[] b,String type){
  if(b.length<12) return false;
  return switch(type){
   case "image/jpeg" -> (b[0]&0xFF)==0xFF&&(b[1]&0xFF)==0xD8;
   case "image/png" -> (b[0]&0xFF)==0x89&&b[1]=='P'&&b[2]=='N'&&b[3]=='G';
   case "image/gif" -> b[0]=='G'&&b[1]=='I'&&b[2]=='F'&&b[3]=='8';
   case "image/webp" -> b[0]=='R'&&b[1]=='I'&&b[2]=='F'&&b[3]=='F'&&b[8]=='W'&&b[9]=='E'&&b[10]=='B'&&b[11]=='P';
   default -> false;
  };
 }
 private CommentDto toDto(PostComment c,long replyCount,ReactionType mine,List<CommentDto> replies){
  boolean deleted=c.getDeletedAt()!=null;
  return new CommentDto(c.getId(),c.getPost().getId(),c.getParent()==null?null:c.getParent().getId(),c.getDepth(),
   deleted?null:c.getContent(),deleted?null:c.getImageUrl(),UserMapper.toDto(c.getAuthor()),
   c.getCreatedAt(),c.getEditedAt(),deleted,replyCount,c.getReactionCount(),mine!=null,
   mine==null?null:mine.name(),replies);
 }
}
