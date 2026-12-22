-- =====================================================================
-- TERRA — 006_kids_admin: administração do Planeta Terrinha (o jogo Kids).
--   biblioteca de exercícios Kids, treino arquivado, fila de treinos por criança, resultado da sessão
--   (concluída ou abandonada) e a partida salva ("Continuar mais tarde").
--
-- APLICADO NO SUPABASE REAL e conferido em 22/12/2026 (tabelas, RLS e permissões). Não rodar de novo e não alterar:
-- este arquivo é o registro do que está no banco. Testado antes em Postgres em memória (tests/kids-supabase-006.test.mjs),
-- partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005, e rodado DUAS vezes seguidas.
-- Cada comando pode ser rodado de novo sem mudar nada (idempotente).
--
-- Só comandos que não destroem: create table if not exists; alter table ... add column if not exists;
-- create (unique) index if not exists; alter table ... enable row level security; grant; create policy dentro de
-- "do $$" que confere pg_policies; insert ... select ... on conflict do nothing; e revoke (passo 19), que só TIRA
-- permissão. Nada apaga dado: nenhum drop, delete, truncate, rename, update em massa, nem coluna removida.
--
-- Quem pode o quê (o mesmo critério do 005: login da equipe E estar em team_members; nada para anon):
--   * kids_exercicios: a equipe lê, cria e edita (aposentar = marcar). Não apaga.
--   * kids_treinos: ganha "arquivado" (o "excluir" do Ricardo = marcar). Continua sem apagar.
--   * kids_filas: a equipe lê, cria e edita (a versão sobe a cada gravação). Não apaga.
--   * kids_sessoes: ganha "resultado" e "fila_item_id". Continua: só insere, não edita nem apaga.
--   * kids_partidas_salvas: a equipe lê, cria e edita (descartar = estado null). Não apaga.
-- Observação: no Supabase, tabela nova já nasce com grant amplo para anon e authenticated (privilégio padrão do
-- esquema public). Duas barreiras: o RLS (não há política para anon nem política de delete) e o passo 19 (revoke),
-- que tira de anon toda permissão e da equipe o delete. O teste confere as duas coisas.
--
-- A fila anda sozinha: um item está concluído se e somente se existe uma linha em kids_sessoes com
-- fila_item_id = id do item e resultado = 'concluida' (o app deduz; não há campo "concluído" para esquecer).
-- =====================================================================

-- ---------- 1. Biblioteca de exercícios Kids ----------
-- 1) Tabela dos exercícios Kids (nome de 1 a 40 letras; medida em repetições ou segundos; aposentado = fora da escolha).
create table if not exists public.kids_exercicios (
  id uuid primary key,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  medida text not null check (medida in ('repeticoes', 'segundos')),
  aposentado boolean not null default false,
  criado_em timestamptz not null default now()
);

-- 2) Nome repetido é recusado, sem diferenciar maiúscula e espaço nas pontas.
create unique index if not exists kids_exercicios_nome_unico on public.kids_exercicios (lower(btrim(nome)));

-- 3) RLS ligada na tabela nova.
alter table public.kids_exercicios enable row level security;

-- 4) A equipe logada lê, cria e edita (sem delete).
grant select, insert, update on public.kids_exercicios to authenticated;

-- 5) Políticas: só quem está em team_members.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_exercicios' and policyname = 'kids_exercicios_le') then
    create policy kids_exercicios_le on public.kids_exercicios for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_exercicios' and policyname = 'kids_exercicios_cria') then
    create policy kids_exercicios_cria on public.kids_exercicios for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_exercicios' and policyname = 'kids_exercicios_edita') then
    create policy kids_exercicios_edita on public.kids_exercicios for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;

-- ---------- 2. Treino arquivado ----------
-- 6) "Excluir" do Ricardo = arquivar (só se o treino não estiver em fila pendente; o app confere).
--    Itens novos: [{ exercicio_id, nome, medida, quantidade }]. Os antigos { tipo, exercicio, repeticoes } ficam
--    como estão: o app converte na leitura.
alter table public.kids_treinos add column if not exists arquivado boolean not null default false;

-- ---------- 3. Fila de treinos por criança ----------
-- 7) Uma fila por criança. itens = [{ id, treino_id }] (a ordem do array é a ordem da fila).
--    Gravar = update ... where crianca_id = $1 and versao = $2 (a versão sobe). Se a versão mudou, o app recarrega.
create table if not exists public.kids_filas (
  crianca_id uuid primary key references public.kids_praticantes(id),
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array'),
  versao integer not null default 1 check (versao >= 1),
  atualizado_em timestamptz not null default now()
);

-- 8) RLS ligada na tabela nova.
alter table public.kids_filas enable row level security;

-- 9) A equipe logada lê, cria e edita (sem delete).
grant select, insert, update on public.kids_filas to authenticated;

-- 10) Políticas: só quem está em team_members.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_filas' and policyname = 'kids_filas_le') then
    create policy kids_filas_le on public.kids_filas for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_filas' and policyname = 'kids_filas_cria') then
    create policy kids_filas_cria on public.kids_filas for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_filas' and policyname = 'kids_filas_edita') then
    create policy kids_filas_edita on public.kids_filas for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;

-- ---------- 4. Resultado da sessão ----------
-- 11) Concluída ou abandonada. As sessões que já existem ficam 'concluida' (todas foram concluídas: o app antigo só
--     gravava ao falar com o Professor). A abandonada é uma linha normal: fim = hora do abandono, contadores até ali.
alter table public.kids_sessoes add column if not exists resultado text not null default 'concluida' check (resultado in ('concluida', 'abandonada'));

-- 12) O item da fila que a sessão jogou (null nas antigas e no jogo sem fila).
alter table public.kids_sessoes add column if not exists fila_item_id uuid;

-- 13) Índice para achar as sessões de um item da fila.
create index if not exists kids_sessoes_fila_item_idx on public.kids_sessoes (fila_item_id);

-- ---------- 5. Partida salva ----------
-- 14) Uma por criança. estado = a sessão inteira (JSON do app); descartar = estado null, nunca delete.
--     versao = versão do formato do estado (o app lê só a que conhece).
create table if not exists public.kids_partidas_salvas (
  crianca_id uuid primary key references public.kids_praticantes(id),
  estado jsonb,
  fila_item_id uuid,
  versao integer not null default 1,
  atualizado_em timestamptz not null default now()
);

-- 15) RLS ligada na tabela nova.
alter table public.kids_partidas_salvas enable row level security;

-- 16) A equipe logada lê, cria e edita (sem delete).
grant select, insert, update on public.kids_partidas_salvas to authenticated;

-- 17) Políticas: só quem está em team_members.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_partidas_salvas' and policyname = 'kids_partidas_le') then
    create policy kids_partidas_le on public.kids_partidas_salvas for select to authenticated using ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_partidas_salvas' and policyname = 'kids_partidas_cria') then
    create policy kids_partidas_cria on public.kids_partidas_salvas for insert to authenticated with check ((select public.is_team_member()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'kids_partidas_salvas' and policyname = 'kids_partidas_edita') then
    create policy kids_partidas_edita on public.kids_partidas_salvas for update to authenticated
      using ((select public.is_team_member())) with check ((select public.is_team_member()));
  end if;
end $$;

-- ---------- 6. Semente da biblioteca ----------
-- 18) Os nomes de exercício que já existem nos treinos antigos (campo "exercicio") viram exercícios Kids, medidos em
--     repetições. Nome repetido (maiúscula/espaço) entra uma vez só; rodar de novo não duplica (on conflict do nothing).
--     Os itens antigos NÃO são reescritos.
insert into public.kids_exercicios (id, nome, medida)
select gen_random_uuid(), min(btrim(item ->> 'exercicio')), 'repeticoes'
from public.kids_treinos t, jsonb_array_elements(t.itens) as item
where jsonb_typeof(item) = 'object' and item ? 'exercicio' and char_length(btrim(item ->> 'exercicio')) between 1 and 40
group by lower(btrim(item ->> 'exercicio'))
on conflict do nothing;

-- ---------- 7. Permissões (o mesmo passo que o 005 tem) ----------
-- 19) Nada para anon (nem para public) nas 3 tabelas novas, e a equipe logada sem delete, truncate, references e trigger.
--     O banco real JÁ está assim (conferido em 22/12/2026: anon sem nenhuma permissão e authenticated sem delete); este
--     passo só registra o que já vale e protege quem criar o banco do zero, onde o privilégio padrão do Supabase dá
--     tudo a anon e authenticated em tabela nova. Só tira permissão: não apaga dado. Rodar de novo não muda nada.
revoke all on public.kids_exercicios, public.kids_filas, public.kids_partidas_salvas from public, anon;
revoke delete, truncate, references, trigger on public.kids_exercicios, public.kids_filas, public.kids_partidas_salvas from authenticated;

-- Para conferir depois de aplicar (só leitura):
--   select tablename, policyname, cmd, roles from pg_policies where tablename in ('kids_exercicios','kids_filas','kids_partidas_salvas') order by 1, 2;
--   select column_name, data_type, column_default from information_schema.columns where table_name in ('kids_sessoes','kids_treinos') and column_name in ('resultado','fila_item_id','arquivado');
--   select count(*) from public.kids_exercicios;
