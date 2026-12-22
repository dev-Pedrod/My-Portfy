package com.myportfy.moderation.api.response;

/** Confirmação genérica: sem contagem, sem estado da fila. */
public record ReportReceipt(Long id, String status) {}
