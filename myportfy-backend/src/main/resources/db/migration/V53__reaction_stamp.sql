-- #787: reações em lote — carimbo da última ação de reação por
-- (pessoa, alvo) para o desempate anti-ressurreição entre aparelhos.
-- Reação é estado, não evento: um lote atrasado (fila offline de
-- outro aparelho) não pode reaplicar um estado que a pessoa já
-- mudou depois. O servidor guarda, por (usuário, alvo), o instante
-- do cliente da última ação aplicada; item com `at` mais velho ou
-- igual ao carimbo é ignorado.
--
-- Tabela própria, e não coluna nas tabelas de reação, porque o
-- carimbo precisa sobreviver à remoção da reação (a linha some) e
-- valer igual para post e comentário — post_view não serve: ela
-- não tem linha do autor no próprio post nem equivalente para
-- comentário. Sem FK para o alvo: o alvo é polimórfico (post ou
-- comentário, resolvido por target_kind) e a linha do carimbo é
-- inofensiva se o alvo some (o lote a ignora na resolução).
create table reaction_stamp (
    user_id bigint not null,
    target_kind varchar(16) not null,
    target_id bigint not null,
    acted_at timestamp(6) not null,
    primary key (user_id, target_kind, target_id),
    constraint fk_reaction_stamp_user foreign key (user_id) references _user (id) on delete cascade
);
