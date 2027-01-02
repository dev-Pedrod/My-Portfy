package com.myportfy.email.application;

/** Destinatário do digest: só o que o envio lê (e-mail, nome e username p/ log). */
public record DigestRecipient(String email, String fullName, String username) {}
