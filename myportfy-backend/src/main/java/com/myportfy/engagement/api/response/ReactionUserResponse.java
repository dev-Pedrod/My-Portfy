package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.AuthorResponse;

/**
 * Uma linha do "quem reagiu": a pessoa e o emoji dela (canonizado,
 * #855). O instante da reação não viaja — a folha não exibe horário
 * (#926); ele segue existindo só na linha interna, para o cursor.
 */
public record ReactionUserResponse(AuthorResponse user, String emoji) {}
