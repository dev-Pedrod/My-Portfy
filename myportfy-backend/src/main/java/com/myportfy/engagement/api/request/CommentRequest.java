package com.myportfy.engagement.api.request;

import jakarta.validation.constraints.Size;

public record CommentRequest(@Size(max = 2000) String content, Long parentId, String imageUrl) {}
