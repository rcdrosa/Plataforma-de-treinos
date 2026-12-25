-- =====================================================================
-- TERRA — 009_kids_mapas_baus: mapas por treino e os lugares dos baús numa lista privada.
--   M-20261225-02 («planeta-terrinha-mapas-1»), itens 1 e 3.
--
-- NÃO APLICADO. Quem aplica é o Claude do Vinicius, depois da revisão do PR. Testado em Postgres em memória
-- (tests/kids-supabase-009.test.mjs), partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005 +
-- 006 + 007 + 008, e rodado DUAS vezes seguidas. Cada comando pode ser rodado de novo sem mudar nada (idempotente).
-- Sem ele o app continua funcionando: os treinos usam os 4 mapas e os baús, a lista de DEMONSTRAÇÃO (inventada).
--
-- O que ALTERA:
--   1. kids_treinos ganha a coluna "biomas" (lista de texto, não nula, padrão os 4 mapas): os treinos que existem
--      ficam com os 4 (o mesmo jogo de hoje). O professor escolhe 1 a 4 no editor.
--   2. tabela NOVA kids_lugares_reais: os lugares do mundo real dos baús (lugar, charada, senha de 1 a 12 caracteres
--      sem espaço nas pontas, ordem e ativo). Só a equipe logada lê, cria e edita (RLS, as mesmas políticas do
--      kids_exercicios do 006). Ninguém apaga: trocar a lista = marcar a antiga como ativo = false.
--      anon e public ficam sem nada (a tabela nasce com o privilégio padrão amplo do Supabase: o revoke o tira).
--   3. kids_praticantes ganha a coluna "bau_pos" (inteiro >= 0, padrão 0): onde a criança está na lista dos baús.
--      A equipe passa a poder editar SÓ essa coluna a mais (grant update (bau_pos)), com uma política de update da
--      equipe. A coluna "arquivado" e a política kids_praticantes_arquiva do 007 ficam como estão; nome, bichinho e
--      temporada continuam sem edição.
--
-- O que APAGA: NADA. Nenhum drop, delete, truncate, rename, update de linhas nem coluna removida.
-- =====================================================================

-- ---------- 1. Mapas por treino ----------
alter table public.kids_treinos add column if not exists biomas text[] not null default '{gelo,floresta,deserto,pantano}'
  check (cardinality(biomas) between 1 and 4 and biomas <@ array['gelo', 'floresta', 'deserto', 'pantano']::text[]);

-- ---------- 2. Lugares dos baús (lista privada) ----------
create table if not exists public.kids_lugares_reais (
  id uuid primary key default gen_random_uuid(),
  lugar text not null check (char_length(btrim(lugar)) > 0),
  charada text not null check (char_length(btrim(charada)) > 0),
  senha text not null check (char_length(senha) between 1 and 12 and senha = btrim(senha)),
  ordem integer not null check (ordem >= 1),
  ativo boolean not null default true,
  criado_em timestamptz default now()
);

alter table public.kids_lugares_reais enable row level security;

-- só a equipe logada (authenticated + a política); nada para public e anon; ninguém apaga
revoke all on public.kids_lugares_reais from public, anon;
revoke delete, truncate, references, trigger on public.kids_lugares_reais from authenticated;
grant select, insert, update on public.kids_lugares_reais to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_lugares_reais' and policyname = 'kids_lugares_reais_le') then
    create policy kids_lugares_reais_le on public.kids_lugares_reais for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_lugares_reais' and policyname = 'kids_lugares_reais_cria') then
    create policy kids_lugares_reais_cria on public.kids_lugares_reais for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_lugares_reais' and policyname = 'kids_lugares_reais_edita') then
    create policy kids_lugares_reais_edita on public.kids_lugares_reais for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;

-- ---------- 3. A posição de cada criança na lista ----------
alter table public.kids_praticantes add column if not exists bau_pos integer not null default 0 check (bau_pos >= 0);

-- a equipe edita SÓ esta coluna a mais (o 005 deu select e insert; o 007, update (arquivado))
grant update (bau_pos) on public.kids_praticantes to authenticated;

-- a política de update da equipe para a posição (igual à kids_praticantes_arquiva do 007, que fica como está)
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_praticantes' and policyname = 'kids_praticantes_bau_pos') then
    create policy kids_praticantes_bau_pos on public.kids_praticantes for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;
