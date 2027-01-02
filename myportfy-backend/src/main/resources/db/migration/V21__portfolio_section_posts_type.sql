-- Permite a secao de Publicacoes (POSTS) no portfolio.
--
-- A V2 criou a check constraint de section_type com os tipos da epoca
-- (HERO, ABOUT, PROJECTS, SKILLS, EXPERIENCE, CONTACT, CUSTOM). O enum
-- SectionType ganhou POSTS depois, mas nenhuma migration atualizou a
-- constraint: salvar um portfolio com a secao de Publicacoes quebrava
-- com violacao de _portfolio_section_section_type_check (500 no
-- PUT /templates/me).
--
-- Recria a constraint com todos os valores atuais do enum, mantendo os
-- tipos antigos. Idempotente: pode rodar de novo sem efeito colateral.
-- PostgreSQL.

alter table _portfolio_section
    drop constraint if exists _portfolio_section_section_type_check;

alter table _portfolio_section
    add constraint _portfolio_section_section_type_check
    check (section_type in
        ('HERO', 'ABOUT', 'PROJECTS', 'SKILLS', 'EXPERIENCE', 'CONTACT',
         'POSTS', 'CUSTOM'));
