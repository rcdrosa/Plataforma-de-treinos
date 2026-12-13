-- =====================================================================
-- TERRA — 002_terminologia: nomes novos (terra-*, em português) para os documentos da nuvem.
-- ESCRITO E TESTADO SÓ EM POSTGRES LOCAL/EM MEMÓRIA (tests/supabase-terminologia.test.mjs).
-- Quem aplica no Supabase real é o Claude do Vinicius, pelo conector, ANTES do merge da branch
-- renomeacao-terra (passo a passo em supabase/LEIA-ME.md). Pode rodar mais de uma vez.
--
-- O que faz (nada é apagado):
--  1. A regra de formato da chave passa a aceitar terra-* além de rpg-terra-* (as linhas antigas ficam).
--  2. O histórico continua fora de app_documents, com o nome antigo e o novo.
--  3. Tabela mapa_chaves_legado: nome antigo -> nome novo (igual a app/mapa-legado.mjs; um teste confere).
--  4. COPIA cada documento rpg-terra-* para o nome novo mantendo valor, VERSÃO, data e autor
--     (o app novo continua reconhecendo a versão que já conhecia). As 30 versões anteriores também são copiadas.
--  5. Espelho de transição: enquanto o site antigo (main) estiver no ar, cada gravação dele num nome antigo
--     é repetida no nome novo, se os dois estiverem no mesmo passo de versão. Se o nome novo já andou
--     sozinho (o app novo gravou), o espelho não mexe nele e a gravação antiga continua só no nome antigo.
--  6. As views de leitura passam a ler os nomes novos.
-- Tabelas, colunas, RLS e permissões não mudam.
-- =====================================================================

begin;

-- ---------- 1 e 2. Regras de chave ----------
alter table public.app_documents drop constraint if exists app_documents_key_format;
alter table public.app_documents add constraint app_documents_key_format
  check (key ~ '^terra-[a-z0-9-]+$' or key ~ '^rpg-terra-[a-z0-9-]+$' or key ~ '^special-achievements/[a-z]+$');
alter table public.app_documents drop constraint if exists app_documents_no_history;
alter table public.app_documents add constraint app_documents_no_history
  check (key <> 'rpg-terra-workout-history' and key <> 'terra-historico-treinos');

-- ---------- 3. Mapa nome antigo -> nome novo ----------
create table if not exists public.mapa_chaves_legado (
  antiga text primary key,
  nova text not null unique
);
alter table public.mapa_chaves_legado enable row level security;
revoke all on public.mapa_chaves_legado from anon, authenticated, public;
insert into public.mapa_chaves_legado (antiga, nova) values
  ('rpg-terra-master-profile-v1', 'terra-perfil-administrador-v1'),
  ('rpg-terra-practitioners', 'terra-alunos'),
  ('rpg-terra-teachers-v1', 'terra-treinadores-v1'),
  ('rpg-terra-exercise-catalog', 'terra-exercicios-catalogo'),
  ('rpg-terra-exercise-quarantine-v1', 'terra-exercicios-quarentena-v1'),
  ('rpg-terra-exercise-filter-options-v1', 'terra-exercicios-filtros-v1'),
  ('rpg-terra-exercise-notes', 'terra-exercicios-notas'),
  ('rpg-terra-workout-library', 'terra-biblioteca-treinos'),
  ('rpg-terra-workout-quarantine-v1', 'terra-treinos-quarentena-v1'),
  ('rpg-terra-workout-archive-snapshots-v1', 'terra-treinos-arquivados-v1'),
  ('rpg-terra-cycle-plans', 'terra-planos-ciclo'),
  ('rpg-terra-training-log', 'terra-registro-frequencia'),
  ('rpg-terra-exercise-loads', 'terra-exercicios-cargas'),
  ('rpg-terra-exercise-substitutions', 'terra-exercicios-substituicoes'),
  ('rpg-terra-achievement-catalog-v1', 'terra-conquistas-catalogo-v1'),
  ('rpg-terra-achievement-activations-v1', 'terra-conquistas-ativacoes-v1'),
  ('rpg-terra-test-achievement-activations-v1', 'terra-conquistas-ativacoes-teste-v1'),
  ('rpg-terra-achievement-inventory-v1', 'terra-conquistas-inventario-v1'),
  ('rpg-terra-achievement-notifications-v1', 'terra-conquistas-notificacoes-v1'),
  ('rpg-terra-xp-reward-state-v1', 'terra-xp-recompensas-v1'),
  ('rpg-terra-demo-practitioners-v44', 'terra-demo-alunos-v44'),
  ('rpg-terra-default-pin-v1', 'terra-pin-padrao-v1'),
  ('rpg-terra-demo-sequences-v22', 'terra-demo-sequencias-v22'),
  ('rpg-terra-demo-cycles-v44', 'terra-demo-ciclos-v44'),
  ('rpg-terra-demo-activities-v44', 'terra-demo-atividades-v44'),
  ('rpg-terra-demo-achievements-v44', 'terra-demo-conquistas-v44'),
  ('rpg-terra-privacy-cleanup-v1', 'terra-limpeza-privacidade-v1')
on conflict (antiga) do update set nova = excluded.nova;

-- ---------- 4. Cópia (versão preservada: o guarda de versão fica desligado só durante a cópia) ----------
alter table public.app_documents disable trigger app_documents_guard_trg;
insert into public.app_documents (key, value, version, updated_at, updated_by)
select m.nova, d.value, d.version, d.updated_at, d.updated_by
from public.app_documents d
join public.mapa_chaves_legado m on m.antiga = d.key
on conflict (key) do nothing;
alter table public.app_documents enable trigger app_documents_guard_trg;

insert into public.app_document_versions (key, version, value, saved_at, saved_by)
select m.nova, v.version, v.value, v.saved_at, v.saved_by
from public.app_document_versions v
join public.mapa_chaves_legado m on m.antiga = v.key
where not exists (
  select 1 from public.app_document_versions x where x.key = m.nova and x.version = v.version
);

-- ---------- 5. Espelho de transição (site antigo grava nome antigo -> repete no nome novo) ----------
create or replace function public.espelhar_chave_legado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nova text;
  v_versao integer;
begin
  select m.nova into v_nova from public.mapa_chaves_legado m where m.antiga = new.key;
  if v_nova is null then
    return null;
  end if;
  select d.version into v_versao from public.app_documents d where d.key = v_nova;
  if v_versao is null then
    -- documento novo no site antigo: nasce também com o nome novo (o guarda dá a versão 1)
    insert into public.app_documents (key, value) values (v_nova, new.value) on conflict (key) do nothing;
  elsif tg_op = 'UPDATE' and v_versao = old.version then
    -- mesmo passo de versão: acompanha (o guarda confere versão + 1 e guarda a anterior)
    update public.app_documents set value = new.value, version = new.version where key = v_nova;
  end if;
  -- versões diferentes: o nome novo já andou sozinho; não é tocado
  return null;
end;
$$;
revoke execute on function public.espelhar_chave_legado() from public, anon, authenticated;

drop trigger if exists espelhar_chave_legado_trg on public.app_documents;
create trigger espelhar_chave_legado_trg
  after insert or update on public.app_documents
  for each row when (new.key like 'rpg-terra-%')
  execute function public.espelhar_chave_legado();

-- ---------- 6. Views de leitura com os nomes novos ----------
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

commit;

-- ---------- Conferência (rodar depois; só leitura) ----------
-- select m.antiga, m.nova, a.version as versao_antiga, n.version as versao_nova, a.value = n.value as igual
-- from public.mapa_chaves_legado m
-- left join public.app_documents a on a.key = m.antiga
-- left join public.app_documents n on n.key = m.nova
-- where a.key is not null
-- order by m.antiga;
