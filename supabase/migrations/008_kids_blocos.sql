-- =====================================================================
-- TERRA — 008_kids_blocos: "Excluir de vez" um exercício também olha DENTRO dos blocos de séries.
--   relato de 23/12/2026 02:26 (aba Montar Treino em blocos de séries).
--
-- NÃO APLICADO. Quem aplica é o Claude do Vinicius, depois da revisão. Testado em Postgres em memória
-- (tests/kids-supabase-008.test.mjs), partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005 +
-- 006 + 007, e rodado DUAS vezes seguidas. Pode ser rodado de novo sem mudar nada (idempotente).
--
-- Por quê: desde os blocos, cada item de kids_treinos.itens pode ser { tipo: "bloco", series, modo, exercicios: [...] },
-- com os exercícios DENTRO de "exercicios". A função do 007 olha só o nível de cima de cada item (exercicio_id e o
-- nome antigo "exercicio") e não veria um exercício dentro de um bloco: deixaria apagar um exercício em uso.
-- O app já recusa isso sozinho (repositorio-kids.mjs, treinosQueUsam); este arquivo põe a mesma regra no banco.
--
-- O que ALTERA (uma coisa só):
--   * troca o corpo da função public.kids_excluir_exercicio(p_id) ("create or replace", mesma assinatura). Fica
--     tudo o que o 007 fazia (security definer, search_path = public, só a equipe, só exercício APOSENTADO, recusa se
--     estiver num treino NÃO arquivado pelo exercicio_id do item ou pelo nome antigo "exercicio") e passa a recusar
--     também quando o exercício está dentro de um bloco ("exercicios") de treino NÃO arquivado, pelo exercicio_id ou
--     pelo nome (sem espaços nas pontas e sem diferenciar maiúsculas).
--   * repete o revoke de public e anon e o grant só para authenticated (o mesmo do 007).
--
-- O que APAGA: NADA ao aplicar. A única instrução que apaga continua DENTRO da função (1 linha de kids_exercicios, só
-- quando o Professor confirma "Excluir de vez" e o exercício está aposentado e fora de treino ativo). Tabelas,
-- colunas, políticas e a outra função (kids_excluir_crianca) não mudam.
-- Nenhum drop, truncate, rename, update em massa, nem coluna removida.
-- =====================================================================

-- 1) A função, com a checagem dentro dos blocos.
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
  -- item plano { exercicio_id, ... } e item antigo { exercicio } (as checagens do 007)
  if exists (
    select 1 from public.kids_treinos t, jsonb_array_elements(t.itens) as item
    where not t.arquivado and jsonb_typeof(item) = 'object'
      and (item ->> 'exercicio_id' = p_id::text or lower(btrim(item ->> 'exercicio')) = lower(btrim(v_nome)))
  ) then
    raise exception 'o exercício está num treino que não foi excluído' using errcode = 'P0001';
  end if;
  -- dentro dos blocos { tipo: "bloco", exercicios: [{ exercicio_id, nome, ... }] }
  if exists (
    select 1
    from public.kids_treinos t,
      jsonb_array_elements(t.itens) as item,
      jsonb_array_elements(case when jsonb_typeof(item -> 'exercicios') = 'array' then item -> 'exercicios' else '[]'::jsonb end) as ex
    where not t.arquivado and jsonb_typeof(ex) = 'object'
      and (ex ->> 'exercicio_id' = p_id::text
        or lower(btrim(ex ->> 'nome')) = lower(btrim(v_nome))
        or lower(btrim(ex ->> 'exercicio')) = lower(btrim(v_nome)))
  ) then
    raise exception 'o exercício está num treino que não foi excluído' using errcode = 'P0001';
  end if;
  delete from public.kids_exercicios where id = p_id and aposentado;
end;
$$;

-- 2) Execução só para a equipe logada (o mesmo do 007).
revoke all on function public.kids_excluir_exercicio(uuid) from public, anon;
grant execute on function public.kids_excluir_exercicio(uuid) to authenticated;

-- Para conferir depois de aplicar (só leitura):
--   select proname, prosecdef, proconfig from pg_proc where proname = 'kids_excluir_exercicio';
--   select position('exercicios' in prosrc) > 0 as olha_blocos from pg_proc where proname = 'kids_excluir_exercicio';
