package com.myportfy.moderation.api.request;

import jakarta.validation.constraints.Size;

public record ModerationActionRequest(@Size(max = 1000) String reason) {}
