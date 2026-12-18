package com.myportfy.utils;
import com.myportfy.services.exceptions.InteractionException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
/** Cursor opaco (createdAt,id) para paginação sem offset. */
public record Cursor(Instant createdAt,long id){
 public static String encode(Instant t,long id){return Base64.getUrlEncoder().withoutPadding().encodeToString((t.toEpochMilli()+":"+id).getBytes(StandardCharsets.UTF_8));}
 public static Cursor decode(String raw){
  if(raw==null||raw.isBlank()) return null;
  try{String[] p=new String(Base64.getUrlDecoder().decode(raw),StandardCharsets.UTF_8).split(":");
   return new Cursor(Instant.ofEpochMilli(Long.parseLong(p[0])),Long.parseLong(p[1]));}
  catch(Exception e){throw InteractionException.unprocessable("INVALID_CURSOR","Cursor de paginação inválido.");}
 }
 public static int clampLimit(Integer limit){return limit==null?20:Math.max(1,Math.min(limit,50));}
}
