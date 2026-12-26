-- #833: saneamento do engajamento de contas já desativadas.
-- A correção da #833 reverte as contribuições da conta nos posts
-- de outros no momento da desativação — mas quem desativou antes
-- dela nunca passa por esse momento de novo, e o fantasma ficaria
-- para sempre (o caso do print: reaction_count 5 com 4 pessoas na
-- lista). Esta migration roda a mesma matemática da reversão, uma
-- única vez (o Flyway garante), sobre as contas hoje desativadas.
--
-- Escopo (decisão do João, 2026-12-26): só contas dentro da janela
-- de 30 dias da reativação (disabled_at recente) e ainda não
-- anonimizadas pelo expurgo (username sem o prefixo removido-).
-- Quem está na janela pode voltar — e a restauração da reativação
-- recomputa das linhas vigentes, então o estado pós-saneamento é
-- exatamente o que a volta espera. Conta já anonimizada fica de
-- fora: as reações dela o expurgo já apagou e recalculou, e os
-- comentários-lápide já não são vivos.
--
-- Resíduo consciente: contribuição cuja linha de post_view já foi
-- expurgada pela retenção (posts com +30 dias) antes da
-- desativação não tem return_count recuperável e o view_count não
-- é distinguível — fica contada, como a própria retenção já
-- registrava ("os contadores ficam, são históricos"). Está fora
-- da janela de relevância do feed (30 dias). O score desses posts
-- ainda é corrigido pela derivação dos gestos (parte B abaixo),
-- que não depende da linha de post_view.
--
-- A matemática espelha PostViewRepository: contadores por contagem
-- direta das linhas da pessoa; score pela escada de profundidade
-- (reagiu 3 + comentou 4 + salvou 5, teto 12, + retorno 1 por vez,
-- teto 3) sobre a linha de post_view — ou, sem a linha, derivada
-- dos gestos gravados com retorno zero (precedente: backfill da
-- V48). Tipos de reação e reply_count não são coluna: corrigem na
-- leitura, sem migration.

-- reaction_count do post: uma linha por (post, pessoa).
update _post p
set reaction_count = reaction_count - (
    select count(*)
    from post_reactions r
    join _user u on u.id = r.user_id
    where r.post_id = p.id
      and p.user_id <> r.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%')
where exists (
    select 1
    from post_reactions r
    join _user u on u.id = r.user_id
    where r.post_id = p.id
      and p.user_id <> r.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- comment_count do post: só comentários vivos (apagado já saiu do
-- contador na exclusão).
update _post p
set comment_count = comment_count - (
    select count(*)
    from post_comments c
    join _user u on u.id = c.author_id
    where c.post_id = p.id
      and c.deleted_at is null
      and p.user_id <> c.author_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%')
where exists (
    select 1
    from post_comments c
    join _user u on u.id = c.author_id
    where c.post_id = p.id
      and c.deleted_at is null
      and p.user_id <> c.author_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- favorite_count do post.
update _post p
set favorite_count = favorite_count - (
    select count(*)
    from post_favorite f
    join _user u on u.id = f.user_id
    where f.post_id = p.id
      and p.user_id <> f.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%')
where exists (
    select 1
    from post_favorite f
    join _user u on u.id = f.user_id
    where f.post_id = p.id
      and p.user_id <> f.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- view_count do post: 1 por linha de post_view da pessoa.
update _post p
set view_count = view_count - (
    select count(*)
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%')
where exists (
    select 1
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- return_count do post: soma do return_count das linhas.
update _post p
set return_count = return_count - (
    select coalesce(sum(pv.return_count), 0)
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%')
where exists (
    select 1
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- engagement_score, parte A: quem tem linha de post_view contribui
-- pela escada sobre a linha (flags + retorno), como na reversão.
update _post p
set engagement_score = engagement_score - coalesce((
    select sum(least(12,
                     (case when pv.reacted then 3 else 0 end)
                         + (case when pv.commented then 4 else 0 end)
                         + (case when pv.saved then 5 else 0 end))
                 + least(3, pv.return_count))
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%'), 0)
where exists (
    select 1
    from post_view pv
    join _user u on u.id = pv.user_id
    where pv.post_id = p.id
      and p.user_id <> pv.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');

-- engagement_score, parte B: quem perdeu a linha de post_view para
-- a retenção, mas tem gesto gravado, contribui pela escada
-- derivada dos gestos (retorno zero — é o resíduo registrado no
-- cabeçalho).
update _post p
set engagement_score = engagement_score - coalesce((
    select sum(least(12,
            (case when exists (select 1 from post_reactions r
                               where r.post_id = p.id and r.user_id = u.id)
                  then 3 else 0 end)
                + (case when exists (select 1 from post_comments c
                                     where c.post_id = p.id and c.author_id = u.id
                                       and c.deleted_at is null)
                        then 4 else 0 end)
                + (case when exists (select 1 from post_favorite f
                                     where f.post_id = p.id and f.user_id = u.id)
                        then 5 else 0 end)))
    from _user u
    where p.user_id <> u.id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%'
      and not exists (select 1 from post_view pv
                      where pv.post_id = p.id and pv.user_id = u.id)
      and (exists (select 1 from post_reactions r
                   where r.post_id = p.id and r.user_id = u.id)
           or exists (select 1 from post_comments c
                      where c.post_id = p.id and c.author_id = u.id
                        and c.deleted_at is null)
           or exists (select 1 from post_favorite f
                      where f.post_id = p.id and f.user_id = u.id))), 0)
where exists (
    select 1
    from _user u
    where p.user_id <> u.id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%'
      and not exists (select 1 from post_view pv
                      where pv.post_id = p.id and pv.user_id = u.id)
      and (exists (select 1 from post_reactions r
                   where r.post_id = p.id and r.user_id = u.id)
           or exists (select 1 from post_comments c
                      where c.post_id = p.id and c.author_id = u.id
                        and c.deleted_at is null)
           or exists (select 1 from post_favorite f
                      where f.post_id = p.id and f.user_id = u.id)));

-- reaction_count de comentário: reações da conta em comentários de
-- posts de outros.
update post_comments c
set reaction_count = reaction_count - (
    select count(*)
    from comment_reactions cr
    join _user u on u.id = cr.user_id
    where cr.comment_id = c.id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%'
      and exists (select 1 from _post p
                  where p.id = c.post_id and p.user_id <> cr.user_id))
where exists (
    select 1
    from comment_reactions cr
    join _user u on u.id = cr.user_id
    join _post p on p.id = c.post_id
    where cr.comment_id = c.id
      and p.user_id <> cr.user_id
      and u.disabled_at is not null
      and u.disabled_at > current_timestamp - interval '30' day
      and u.username not like 'removido-%');
