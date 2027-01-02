package com.myportfy.engagement.api.request;

import jakarta.validation.constraints.Size;

public record CommentRequest(@Size(max = 2000) String content, java.util.UUID parentPublicId, String imageUrl) {}
