package com.myportfy.moderation.api.response;

import java.util.List;

public record ModerationCasePage(List<ModerationCaseResponse> items, String nextCursor) {}
