package com.myportfy.services.serviceImpl;
import com.myportfy.domain.User;
import com.myportfy.repositories.UserRepository;
import com.myportfy.security.CurrentUserProvider;
import com.myportfy.services.exceptions.EmailNotConfirmedException;
import com.myportfy.services.exceptions.InteractionException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
/** Usuário logado com e-mail confirmado, regra comum de reagir/comentar (como publicar). */
@Component
public class ConfirmedUser {
 private final CurrentUserProvider currentUser; private final UserRepository users;
 public ConfirmedUser(CurrentUserProvider c,UserRepository u){currentUser=c;users=u;}
 public User require(){
  Long id=currentUser.id();
  if(id==null) throw new InteractionException(HttpStatus.UNAUTHORIZED,"UNAUTHORIZED","Você precisa estar logado.");
  User user=users.findById(id).orElseThrow(()->new InteractionException(HttpStatus.UNAUTHORIZED,"UNAUTHORIZED","Você precisa estar logado."));
  if(!Boolean.TRUE.equals(user.getIsEmailEnabled()))
   throw new EmailNotConfirmedException("Você precisa confirmar seu e-mail para interagir.");
  return user;
 }
 public Long idOrNull(){return currentUser.id();}
}
