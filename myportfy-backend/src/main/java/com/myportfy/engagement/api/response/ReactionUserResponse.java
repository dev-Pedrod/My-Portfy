package com.myportfy.engagement.api.response;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.engagement.domain.ReactionType;
import java.time.Instant;

public record ReactionUserResponse(UserResponse user, ReactionType type, Instant createdAt) {}
