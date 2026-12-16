-- =====================================================================
-- TERRA — 003_aluno_por_id: histórico de treinos ligado ao ID do aluno (não ao nome).
-- Lote regras-ricardo-lgpd, Parte B (item B6).
--
-- ESCRITO E TESTADO SÓ EM POSTGRES EM MEMÓRIA (tests/aluno-por-id-supabase.test.mjs, com o 001 como foi
-- aplicado no Supabase real e o 002 por cima). AINDA NÃO FOI APLICADO NO SUPABASE REAL.
--
-- Como aplicar (Vinicius, ou o Claude dele pelo conector do Supabase): abrir o SQL Editor do projeto,
-- colar este arquivo inteiro e rodar UMA vez, DEPOIS que o site com a Parte B estiver no ar
-- (antes disso não faz mal, mas o site antigo ainda grava o nome no lugar do id).
-- Pode rodar de novo sem efeito (idempotente). Não apaga nada.
--
-- O que faz:
--  1. Garante a coluna practitioner_id e o índice (practitioner_id, completed_at) em workout_history_entries.
--     Os dois já existem desde o 001; aqui é só para o arquivo valer sozinho.
--  2. practitioner_name CONTINUA obrigatório (not null): passa a ser só o RÓTULO (o nome mostrado na tela).
--     A anonimização da Parte C troca o texto ("Aluno removido 001"), mas nunca deixa vazio.
--  3. Corrige as linhas antigas em que practitioner_id ficou vazio ou com o NOME do aluno (o app antigo
--     mandava o nome quando não achava o id): troca pelo id do aluno, MAS SÓ quando um único aluno de
--     terra-alunos tem aquele nome. Nome repetido ou que não existe mais: a linha fica como está
--     (não adivinha; o app guarda esses casos em pendentesPorNome para decisão humana).
--     Linha cujo practitioner_id já é um id ("practitioner-…") não é tocada, mesmo que o aluno não exista.
--     A coluna entry (o registro completo) NÃO é alterada: o app corrige o studentId dentro dele na
--     próxima abertura e reenvia a linha pelo caminho normal.
-- Tabelas novas, RLS e permissões: nenhuma mudança.
-- =====================================================================

begin;

-- ---------- 1. Coluna e índice por id ----------
alter table public.workout_history_entries add column if not exists practitioner_id text;
create index if not exists workout_history_practitioner_idx
  on public.workout_history_entries (practitioner_id, completed_at desc);

-- ---------- 2. practitioner_name segue como rótulo obrigatório (sem mudança de coluna) ----------
comment on column public.workout_history_entries.practitioner_id is
  'ID do aluno (chave). Preenchido pelo app; nulo só em registro antigo cujo nome não identifica um único aluno.';
comment on column public.workout_history_entries.practitioner_name is
  'Nome do aluno no momento do treino: só rótulo para exibição (não identifica o aluno).';

-- ---------- 3. Linhas antigas: nome -> id, só com nome único ----------
with alunos as (
  select p->>'id' as id, p->>'name' as name
  from public.app_documents d,
       jsonb_array_elements(case jsonb_typeof(d.value) when 'array' then d.value else '[]'::jsonb end) p
  where d.key = 'terra-alunos'
    and coalesce(p->>'id', '') <> ''
    and coalesce(p->>'name', '') <> ''
),
nome_unico as (
  select name, min(id) as id
  from alunos
  group by name
  having count(*) = 1
)
update public.workout_history_entries h
set practitioner_id = u.id
from nome_unico u
where u.name = coalesce(nullif(h.practitioner_id, ''), h.practitioner_name)
  and (
    nullif(h.practitioner_id, '') is null
    or (h.practitioner_id not like 'practitioner-%'
        and h.practitioner_id not in (select id from alunos))
  );

commit;

-- Conferência (opcional, só leitura): linhas que continuam sem id de aluno conhecido.
-- select h.id, h.practitioner_id, h.practitioner_name, h.completed_date
-- from public.workout_history_entries h
-- where h.practitioner_id is null
--    or h.practitioner_id not in (
--      select p->>'id' from public.app_documents d, jsonb_array_elements(d.value) p where d.key = 'terra-alunos')
-- order by h.completed_at;
