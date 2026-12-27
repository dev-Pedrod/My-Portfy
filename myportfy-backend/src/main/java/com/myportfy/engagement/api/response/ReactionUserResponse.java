package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.AuthorResponse;
import java.time.Instant;

/** Uma linha do "quem reagiu": a pessoa, o emoji dela (canonizado, #855) e quando reagiu. */
public record ReactionUserResponse(AuthorResponse user, String emoji, Instant createdAt) {}
