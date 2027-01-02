-- Timeouts por papel no banco: valem mesmo atrás do pooler do Neon
-- (SET de sessão não é confiável em transaction pooling). Query
-- acima de 30s é cancelada e transação ociosa não segura conexão
-- por mais de 30s. Best-effort: se o papel da aplicação não puder
-- alterar a si mesmo, a migration não quebra o deploy e o ajuste
-- manual está em docs/database-timeouts.md.
DO $$
BEGIN
    EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', current_user, '30s');
    EXECUTE format('ALTER ROLE %I SET idle_in_transaction_session_timeout = %L', current_user, '30s');
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'Sem privilégio para ALTER ROLE; aplicar timeouts manualmente (docs/database-timeouts.md).';
END $$;
