-- =====================================================================
-- TERRA — 007_kids_arquivar_excluir: arquivar criança e excluir de vez (criança arquivada e exercício aposentado).
--   relatos de 23/12/2026 02:23 (criança) e 02:29 (exercício).
--
-- NÃO APLICADO. Quem aplica é o Claude do Vinicius, depois da revisão. Testado em Postgres em memória
-- (tests/kids-supabase-007.test.mjs), partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005 + 006,
-- e rodado DUAS vezes seguidas. Cada comando pode ser rodado de novo sem mudar nada (idempotente).
--
-- O que ALTERA:
--   * kids_praticantes ganha a coluna "arquivado" (boolean, não nula, padrão false): todas as crianças que existem
--     ficam NÃO arquivadas. Arquivar = marcar; volta atrás com "Voltar a ativas".
--   * a equipe logada passa a poder EDITAR só essa coluna de kids_praticantes (grant update (arquivado)) e ganha a
--     política de update da equipe. O nome, o bichinho e a temporada continuam sem edição.
--   * duas funções novas: kids_excluir_exercicio(p_id) e kids_excluir_crianca(p_id).
--
-- O que APAGA: NADA ao aplicar. As ÚNICAS instruções que apagam linha do Kids estão DENTRO destas duas funções, e
-- só rodam quando o Professor confirma "Excluir de vez" na administração:
--   * kids_excluir_exercicio(p_id): apaga 1 linha de kids_exercicios, só se o exercício estiver APOSENTADO e não
--     estiver em nenhum treino não arquivado. Os treinos antigos e o histórico guardam o nome e a medida (nada some
--     deles).
--   * kids_excluir_crianca(p_id): só se a criança estiver ARQUIVADA. Numa transação só, apaga as linhas dela em
--     kids_sessoes (histórico), kids_filas (fila), kids_partidas_salvas (partida salva) e por fim a linha dela em
--     kids_praticantes. Se qualquer passo falhar, nada é apagado.
-- As duas: security definer (rodam com o dono das tabelas, porque a equipe continua SEM delete nas tabelas),
-- search_path = public, exigem public.is_team_member(), recusam o que não está aposentado/arquivado.
-- Execução: tirada de public e anon; dada só a authenticated (e a função confere a equipe por dentro).
-- Nenhum drop, truncate, rename, update em massa, nem coluna removida.
-- =====================================================================

-- ---------- 1. Criança arquivada ----------
-- 1) A coluna (as crianças de hoje ficam ativas).
alter table public.kids_praticantes add column if not exists arquivado boolean not null default false;

-- 2) A equipe edita SÓ a coluna arquivado (o 005 deu a kids_praticantes só select e insert).
grant update (arquivado) on public.kids_praticantes to authenticated;

-- 3) Política de update: só quem está em team_members.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_praticantes' and policyname = 'kids_praticantes_arquiva') then
    create policy kids_praticantes_arquiva on public.kids_praticantes for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;

-- ---------- 2. Excluir de vez um exercício aposentado ----------
-- 4) Recusa: fora da equipe (42501); não existe ou não está aposentado; está em treino NÃO arquivado (pelo
--    exercicio_id dos itens novos ou pelo nome dos itens antigos { exercicio }).
create or replace function public.kids_excluir_exercicio(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text;
begin
  if not public.is_team_member() then
    raise exception 'só a equipe pode excluir' using errcode = '42501';
  end if;
  select nome into v_nome from public.kids_exercicios where id = p_id and aposentado for update;
  if v_nome is null then
    raise exception 'o exercício não existe ou não está aposentado' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.kids_treinos t, jsonb_array_elements(t.itens) as item
    where not t.arquivado and jsonb_typeof(item) = 'object'
      and (item ->> 'exercicio_id' = p_id::text or lower(btrim(item ->> 'exercicio')) = lower(btrim(v_nome)))
  ) then
    raise exception 'o exercício está num treino que não foi excluído' using errcode = 'P0001';
  end if;
  delete from public.kids_exercicios where id = p_id and aposentado;
end;
$$;

-- 5) Execução só para a equipe logada.
revoke all on function public.kids_excluir_exercicio(uuid) from public, anon;
grant execute on function public.kids_excluir_exercicio(uuid) to authenticated;

-- ---------- 3. Excluir de vez uma criança arquivada ----------
-- 6) Recusa: fora da equipe (42501); não existe ou não está arquivada. Apaga histórico, fila, partida salva e a
--    criança, nessa ordem (as três primeiras apontam para kids_praticantes), numa transação só (a da chamada).
create or replace function public.kids_excluir_crianca(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_team_member() then
    raise exception 'só a equipe pode excluir' using errcode = '42501';
  end if;
  perform 1 from public.kids_praticantes where id = p_id and arquivado for update;
  if not found then
    raise exception 'a criança não existe ou não está arquivada' using errcode = 'P0001';
  end if;
  delete from public.kids_sessoes where praticante_id = p_id;
  delete from public.kids_filas where crianca_id = p_id;
  delete from public.kids_partidas_salvas where crianca_id = p_id;
  delete from public.kids_praticantes where id = p_id and arquivado;
end;
$$;

-- 7) Execução só para a equipe logada.
revoke all on function public.kids_excluir_crianca(uuid) from public, anon;
grant execute on function public.kids_excluir_crianca(uuid) to authenticated;

-- Para conferir depois de aplicar (só leitura):
--   select column_name, data_type, column_default from information_schema.columns where table_name = 'kids_praticantes' and column_name = 'arquivado';
--   select policyname, cmd from pg_policies where tablename = 'kids_praticantes' order by 1;
--   select routine_name, security_type from information_schema.routines where routine_name like 'kids_excluir_%';
--   select grantee, privilege_type from information_schema.routine_privileges where routine_name like 'kids_excluir_%' order by 1;
