-- =====================================================================
-- RPG TERRA — esquema do Supabase (arquivo único, pode rodar mais de uma vez)
-- Cole tudo no SQL Editor do projeto do Ricardo e clique em Run.
--
-- Atualizado na renomeação (14/12/2026) para um banco NOVO já nascer como o real ficará depois do
-- 002_terminologia.sql: chaves terra-* (as antigas rpg-terra-* continuam aceitas) e views com os nomes novos.
-- O banco real NÃO roda este arquivo de novo: lá se aplica só supabase/migrations/002_terminologia.sql.
-- A versão aplicada em 12/12/2026 está guardada em tests/fixtures/supabase-001-aplicado-2026-12-12.sql.
--
-- Desenho (resumo):
--  * app_documents ........ 1 linha por "chave" que hoje mora no localStorage
--                           (terra-*; antes rpg-terra-*), em jsonb, sem perder nada. Tem controle
--                           de versão para duas pessoas não sobrescreverem uma a outra.
--  * app_document_versions  cópia das 30 versões anteriores de cada documento (desfazer).
--  * workout_history_entries 1 linha por treino concluído (substitui a tabela do D1).
--  * views v_* ............ leitura em SQL: praticantes, exercícios, treinos,
--                           cargas por exercício e frequência (para evolução).
--  * team_members ......... quem pode entrar. Login compartilhado = 1 usuário aqui.
--  * bucket special-achievements: imagens das conquistas especiais (privado).
-- Segurança: RLS ligado em tudo; anon não acessa nada; só quem está em
-- team_members lê e escreve. Nenhuma chave secreta vai para o navegador.
-- =====================================================================

-- ---------- 1. Quem pode entrar ----------
create table if not exists public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  label text,
  created_at timestamptz not null default now()
);
alter table public.team_members enable row level security;

create or replace function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_members m where m.user_id = (select auth.uid()));
$$;

-- ---------- 2. Documentos (espelho do localStorage) ----------
create table if not exists public.app_documents (
  key text primary key,
  value jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint app_documents_key_format check (key ~ '^terra-[a-z0-9-]+$' or key ~ '^rpg-terra-[a-z0-9-]+$' or key ~ '^special-achievements/[a-z]+$'),
  -- o histórico de treinos NÃO mora aqui: tem tabela própria (linha por treino)
  constraint app_documents_no_history check (key <> 'rpg-terra-workout-history' and key <> 'terra-historico-treinos')
);
alter table public.app_documents enable row level security;

create table if not exists public.app_document_versions (
  id bigserial primary key,
  key text not null,
  version integer not null,
  value jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by uuid
);
create index if not exists app_document_versions_key_idx on public.app_document_versions (key, version desc);
alter table public.app_document_versions enable row level security;

create or replace function public.app_documents_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    new.updated_at := now();
    new.updated_by := (select auth.uid());
    return new;
  end if;
  -- UPDATE: quem salva precisa ter lido a versão atual (controle otimista)
  if new.version <> old.version + 1 then
    raise exception 'version_conflict: documento % está na versão %, a gravação partiu da versão %',
      old.key, old.version, new.version - 1 using errcode = '40001';
  end if;
  insert into public.app_document_versions (key, version, value, saved_by)
    values (old.key, old.version, old.value, old.updated_by);
  delete from public.app_document_versions v
    where v.key = old.key and v.version <= old.version - 30;
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;

drop trigger if exists app_documents_guard_trg on public.app_documents;
create trigger app_documents_guard_trg
  before insert or update on public.app_documents
  for each row execute function public.app_documents_guard();

-- ---------- 3. Histórico de treinos (uma linha por treino concluído) ----------
create table if not exists public.workout_history_entries (
  id text primary key,
  practitioner_id text,
  practitioner_name text not null,
  workout_id text not null,
  workout_name text not null,
  letter text not null,
  completed_date date not null,
  completed_at timestamptz not null,
  entry jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists workout_history_practitioner_idx
  on public.workout_history_entries (practitioner_id, completed_at desc);
create index if not exists workout_history_name_idx
  on public.workout_history_entries (practitioner_name, completed_at desc);
alter table public.workout_history_entries enable row level security;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists workout_history_touch_trg on public.workout_history_entries;
create trigger workout_history_touch_trg
  before update on public.workout_history_entries
  for each row execute function public.touch_updated_at();

-- ---------- 4. Permissões e RLS (só team_members) ----------
revoke all on public.team_members, public.app_documents, public.app_document_versions,
  public.workout_history_entries from anon, public;
grant select on public.team_members to authenticated;
grant select, insert, update, delete on public.app_documents to authenticated;
grant select on public.app_document_versions to authenticated;
grant select, insert, update, delete on public.workout_history_entries to authenticated;
grant usage, select on sequence public.app_document_versions_id_seq to authenticated;

drop policy if exists team_members_self on public.team_members;
create policy team_members_self on public.team_members
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists app_documents_team on public.app_documents;
create policy app_documents_team on public.app_documents
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

drop policy if exists app_document_versions_team on public.app_document_versions;
create policy app_document_versions_team on public.app_document_versions
  for select to authenticated using ((select public.is_team_member()));

drop policy if exists workout_history_team on public.workout_history_entries;
create policy workout_history_team on public.workout_history_entries
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

revoke execute on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;
revoke execute on function public.app_documents_guard() from public, anon, authenticated;

-- ---------- 5. Views de leitura (para ver evolução e frequência em SQL) ----------
-- security_invoker: a view obedece ao RLS de quem consulta.
create or replace view public.v_practitioners with (security_invoker = true) as
select p->>'id' as id,
       p->>'name' as name,
       p->>'className' as class_name,
       nullif(p->>'level','')::int as level,
       coalesce((p->>'active')::boolean, true) as active,
       coalesce((p->>'quarantined')::boolean, false) as quarantined,
       nullif(p->>'birthDate','') as birth_date,
       coalesce((p->>'isTestData')::boolean, false) as is_test_data,
       (p - 'pin') as profile            -- o PIN nunca sai por aqui
from public.app_documents d, jsonb_array_elements(case jsonb_typeof(d.value) when 'array' then d.value else '[]'::jsonb end) p
where d.key = 'terra-alunos';

create or replace view public.v_exercises with (security_invoker = true) as
select e->>'id' as id,
       e->>'name' as name,
       e->>'category' as category,
       e->>'movementPattern' as movement_pattern,
       e->>'measureType' as measure_type,
       e->>'laterality' as laterality,
       e->>'instruction' as instruction,
       coalesce((e->>'isTestData')::boolean, false) as is_test_data,
       e as item
from public.app_documents d, jsonb_array_elements(case jsonb_typeof(d.value) when 'array' then d.value else '[]'::jsonb end) e
where d.key = 'terra-exercicios-catalogo';

create or replace view public.v_workouts with (security_invoker = true) as
select w->>'id' as id,
       w->>'name' as name,
       w->>'tier' as tier,
       w->>'assignmentType' as assignment_type,
       w->>'target' as target,
       jsonb_array_length(coalesce(w->'blocks','[]'::jsonb)) as block_count,
       w as template
from public.app_documents d, jsonb_array_elements(case jsonb_typeof(d.value) when 'array' then d.value else '[]'::jsonb end) w
where d.key = 'terra-biblioteca-treinos';

-- uma linha por exercício executado, com a carga digitada (texto) e o 1º número dela
create or replace view public.v_exercise_loads with (security_invoker = true) as
select h.id as history_id,
       h.practitioner_id,
       h.practitioner_name,
       h.completed_date,
       h.completed_at,
       h.workout_name,
       h.letter,
       b->>'name' as block_name,
       coalesce(x->>'catalogExerciseId', x->>'exerciseId') as exercise_id,
       x->>'name' as exercise_name,
       x->>'repetitions' as repetitions,
       nullif(btrim(x->>'load'), '') as load_text,
       case when (x->>'load') ~ '[0-9]'
            then replace((regexp_match(x->>'load', '[0-9]+(?:[.,][0-9]+)?'))[1], ',', '.')::numeric end as load_number
from public.workout_history_entries h,
     jsonb_array_elements(coalesce(h.entry->'blocks','[]'::jsonb)) b,
     jsonb_array_elements(coalesce(b->'exercises','[]'::jsonb)) x
where h.deleted_at is null;

-- frequência: um dia de treino por linha e por pessoa (vários treinos no mesmo dia contam 1 dia)
create or replace view public.v_attendance with (security_invoker = true) as
select practitioner_id,
       practitioner_name,
       completed_date,
       count(*) as workouts_that_day,
       date_trunc('week', completed_date)::date as week_start
from public.workout_history_entries
where deleted_at is null
group by practitioner_id, practitioner_name, completed_date;

revoke all on public.v_practitioners, public.v_exercises, public.v_workouts,
  public.v_exercise_loads, public.v_attendance from anon, public;
grant select on public.v_practitioners, public.v_exercises, public.v_workouts,
  public.v_exercise_loads, public.v_attendance to authenticated;

-- ---------- 6. Imagens das conquistas especiais (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('special-achievements', 'special-achievements', false, 5242880,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists special_achievements_team_all on storage.objects;
create policy special_achievements_team_all on storage.objects
  for all to authenticated
  using (bucket_id = 'special-achievements' and (select public.is_team_member()))
  with check (bucket_id = 'special-achievements' and (select public.is_team_member()));

-- ---------- 7. Ajudante para incluir o login compartilhado ----------
-- Não fica exposto à API (só o SQL Editor, que roda como administrador, usa).
create or replace function public.add_team_member(p_email text, p_label text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    return 'Usuário não encontrado: crie-o primeiro em Authentication > Users.';
  end if;
  insert into public.team_members (user_id, label) values (v_id, p_label)
    on conflict (user_id) do update set label = excluded.label;
  return 'ok: ' || p_email || ' agora pode entrar.';
end;
$$;
revoke execute on function public.add_team_member(text, text) from public, anon, authenticated;

-- =====================================================================
-- PASSO 2 (depois de criar o usuário em Authentication > Users):
--   select public.add_team_member('EMAIL-DO-LOGIN-COMPARTILHADO', 'Equipe TERRA');
-- =====================================================================
