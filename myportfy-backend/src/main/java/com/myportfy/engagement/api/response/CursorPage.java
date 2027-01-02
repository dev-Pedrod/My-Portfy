package com.myportfy.engagement.api.response;

import java.util.List;

public record CursorPage<T>(List<T> items, String nextCursor) {}
