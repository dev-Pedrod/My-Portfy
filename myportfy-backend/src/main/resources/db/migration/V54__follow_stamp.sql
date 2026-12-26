-- #791: seguir em lote — carimbo da última ação de seguir por
-- (seguidor, seguido) para o desempate anti-ressurreição entre
-- aparelhos. Seguir é estado, não evento: um lote atrasado (fila
-- offline de outro aparelho) não pode reaplicar um estado que a
-- pessoa já mudou depois. O servidor guarda, por (seguidor,
-- seguido), o instante do cliente da última ação aplicada; item
-- com `at` mais velho ou igual ao carimbo é ignorado.
--
-- Tabela própria, e não coluna em user_follow, porque o carimbo
-- precisa sobreviver ao desseguir (a linha da relação some) —
-- mesmo motivo da reaction_stamp (V53). FKs para _user nos dois
-- lados: conta excluída leva os carimbos dela junto, como a
-- própria relação user_follow.
create table follow_stamp (
    follower_id bigint not null,
    following_id bigint not null,
    acted_at timestamp(6) not null,
    primary key (follower_id, following_id),
    constraint fk_follow_stamp_follower foreign key (follower_id) references _user (id) on delete cascade,
    constraint fk_follow_stamp_following foreign key (following_id) references _user (id) on delete cascade
);
