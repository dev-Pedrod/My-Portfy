package com.myportfy.integration;

import org.hibernate.resource.jdbc.spi.StatementInspector;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;

/** Conta todo SQL preparado pelo Hibernate (queries, lazy loads e coleções). */
public class CountingStatementInspector implements StatementInspector {

    public static final AtomicInteger COUNT = new AtomicInteger();
    public static final List<String> STATEMENTS = new CopyOnWriteArrayList<>();

    public static void reset() {
        COUNT.set(0);
        STATEMENTS.clear();
    }

    @Override
    public String inspect(String sql) {
        COUNT.incrementAndGet();
        STATEMENTS.add(sql);
        return sql;
    }
}
