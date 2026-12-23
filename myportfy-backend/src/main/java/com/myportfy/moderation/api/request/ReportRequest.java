package com.myportfy.moderation.api.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReportRequest(
        @NotBlank String targetType,
        Long targetId,
        java.util.UUID targetPublicId,
        @NotBlank String reason,
        @Size(max = 1000) String details) {}
