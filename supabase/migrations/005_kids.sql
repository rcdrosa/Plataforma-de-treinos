-- =====================================================================
-- TERRA — 005_kids: Jogo Kids (Temporada 1). Depósito privado dos arquivos do jogo e as 3 tabelas.
--
-- APLICADO NO SUPABASE REAL EM 20/12/2026 E CONFERIDO. Não rodar de novo (é idempotente, mas não há motivo) e não
-- alterar: este arquivo é o registro do que está no banco. Testado antes em Postgres em memória
-- (tests/kids-supabase.test.mjs), partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004.
--
-- Sem DROP: não apaga tabela, coluna, linha nem política. Idempotente: rodar de novo não muda nada
-- (create ... if not exists; políticas criadas só quando ainda não existem; o depósito, se já existir,
-- volta a ser privado com o limite e os tipos abaixo).
--
-- Quem pode o quê (o mesmo critério do resto do banco: login da equipe E estar em team_members):
--   * depósito "kids" (privado, 20 MB por arquivo, png/webp/jpeg/mp3): a equipe lê, envia e substitui.
--     Ninguém apaga pelo app. Quem não fez login (anon) não vê nada: não há política para anon.
--   * kids_praticantes: a equipe lê e cadastra (só nome ou apelido, LGPD). Não edita nem apaga.
--   * kids_treinos: a equipe lê, cria e edita (o Ricardo reaproveita o treino). Não apaga.
--   * kids_sessoes: a equipe lê e grava a sessão terminada uma vez (o app usa "insert ... on conflict do
--     nothing": um duplo clique não duplica). Não edita nem apaga.
-- O resumo da criança (monstros, baús, figurinhas, horas) é somado de kids_sessoes; não há total guardado.
-- =====================================================================

begin;

-- ---------- 1. Depósito privado dos arquivos do jogo ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kids', 'kids', false, 20971520, array['image/png','image/webp','image/jpeg','audio/mpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'kids_equipe_le') then
    create policy kids_equipe_le on storage.objects
      for select to authenticated
      using (bucket_id = 'kids' and (select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'kids_equipe_envia') then
    create policy kids_equipe_envia on storage.objects
      for insert to authenticated
      with check (bucket_id = 'kids' and (select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'kids_equipe_substitui') then
    create policy kids_equipe_substitui on storage.objects
      for update to authenticated
      using (bucket_id = 'kids' and (select public.is_team_member()))
      with check (bucket_id = 'kids' and (select public.is_team_member()));
  end if;
end $$;

-- ---------- 2. Tabelas ----------
create table if not exists public.kids_praticantes (
  id uuid primary key,
  nome text not null check (char_length(btrim(nome)) between 1 and 30),   -- só nome ou apelido (LGPD)
  personagem text not null check (char_length(personagem) between 1 and 40),
  temporada integer not null default 1,
  criado_em timestamptz not null default now()
);

create table if not exists public.kids_treinos (
  id uuid primary key,
  nome text not null check (char_length(nome) between 1 and 60),
  itens jsonb not null check (jsonb_typeof(itens) = 'array'),             -- [{ tipo, exercicio, repeticoes }]
  nevoa integer not null check (nevoa between 1 and 100),
  criado_em timestamptz not null default now()
);

create table if not exists public.kids_sessoes (
  id uuid primary key,
  praticante_id uuid not null references public.kids_praticantes(id),
  treino_id uuid,                     -- o treino pode mudar depois: a cópia usada fica em missao.treino
  missao jsonb not null,              -- { dado, baus, monstros, figurinha, treino, paradas }
  inicio timestamptz not null,        -- o OK do dado
  fim timestamptz not null,           -- a conversa com o Professor Terra
  tempo_total_s integer not null check (tempo_total_s >= 0),
  tempo_ativo_s integer not null check (tempo_ativo_s >= 0),
  baus_abertos integer not null check (baus_abertos >= 0),
  monstros_derrotados integer not null check (monstros_derrotados >= 0),
  monstros_total integer not null check (monstros_total >= 0),
  figurinha boolean not null,
  eventos jsonb not null default '[]'::jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists kids_sessoes_praticante_idx on public.kids_sessoes (praticante_id);

alter table public.kids_praticantes enable row level security;
alter table public.kids_treinos enable row level security;
alter table public.kids_sessoes enable row level security;

-- ---------- 3. Permissões (só a equipe logada; nada para anon) ----------
revoke all on public.kids_praticantes, public.kids_treinos, public.kids_sessoes from public, anon, authenticated;
grant select, insert on public.kids_praticantes to authenticated;
grant select, insert, update on public.kids_treinos to authenticated;
grant select, insert on public.kids_sessoes to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_praticantes' and policyname = 'kids_praticantes_le') then
    create policy kids_praticantes_le on public.kids_praticantes for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_praticantes' and policyname = 'kids_praticantes_cadastra') then
    create policy kids_praticantes_cadastra on public.kids_praticantes for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_treinos' and policyname = 'kids_treinos_le') then
    create policy kids_treinos_le on public.kids_treinos for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_treinos' and policyname = 'kids_treinos_cria') then
    create policy kids_treinos_cria on public.kids_treinos for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_treinos' and policyname = 'kids_treinos_edita') then
    create policy kids_treinos_edita on public.kids_treinos for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_sessoes' and policyname = 'kids_sessoes_le') then
    create policy kids_sessoes_le on public.kids_sessoes for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_sessoes' and policyname = 'kids_sessoes_grava') then
    create policy kids_sessoes_grava on public.kids_sessoes for insert to authenticated with check ((select public.is_team_member()));
  end if;
end $$;

commit;

-- Para conferir depois de aplicar (só leitura):
--   select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'kids';
--   select tablename, policyname, cmd, roles from pg_policies where policyname like 'kids%' order by 1, 2;
--   select count(*) from public.kids_sessoes;
