-- =====================================================================
-- TERRA — 004_relatos_erro: definição da tabela dos relatos de erro (botão "Registrar erro").
-- Lote regras-ricardo-lgpd, item D5.
--
-- A tabela public.terra_relatos_erro JÁ EXISTE no Supabase real (foi criada à mão na fase de teste),
-- mas não estava em nenhuma migração. Este arquivo escreve a definição para o repositório.
-- ESCRITO E TESTADO SÓ EM POSTGRES EM MEMÓRIA (tests/relatos-erro-supabase.test.mjs). AINDA NÃO FOI
-- APLICADO NO SUPABASE REAL. Tudo marcado [CONFIRMAR] foi deduzido do código do app
-- (src/funcionalidades/relatos/) e precisa ser conferido contra a tabela real antes de aplicar:
--   select column_name, data_type, is_nullable, column_default
--   from information_schema.columns where table_schema = 'public' and table_name = 'terra_relatos_erro';
--   select policyname, cmd, roles, qual, with_check from pg_policies where tablename = 'terra_relatos_erro';
--
-- Idempotente: pode rodar de novo sem efeito. Não apaga nenhuma linha, coluna nem política com outro nome.
-- Se a tabela real tiver políticas com outros nomes, elas CONTINUAM valendo (o RLS soma as permissões).
--
-- O que o app faz hoje (RelatarErro.tsx + montar-relato.mjs):
--   * só INSERE, logado com o login da equipe (o botão fica dentro do portão da nuvem), sem pedir a linha
--     de volta (supabase-js .insert() sem .select(): não precisa de SELECT);
--   * manda: descricao, tela, url, perfil, navegador, console_erros, versao_app;
--   * NÃO manda: id, criado_em, user_id, status, nota (vêm do banco ou são preenchidos à mão depois).
--   * A leitura é feita pelo Vinicius no painel/conector do Supabase (sem tela no app: item C18).
-- =====================================================================

begin;

-- ---------- 1. Tabela (quando não existe) ----------
create table if not exists public.terra_relatos_erro (
  id uuid primary key default gen_random_uuid(),        -- [CONFIRMAR] uuid (o relato 1c7bee1d… tem cara de uuid)
  criado_em timestamptz not null default now(),
  user_id uuid default auth.uid(),                       -- [CONFIRMAR] preenchido pelo banco (o app não manda)
  descricao text not null,                               -- até 4000 caracteres (LIMITE_DESCRICAO no app)
  tela text,                                             -- título da tela (até 300)
  url text,                                              -- endereço já sem senha/PIN/token (até 600)
  perfil jsonb,                                          -- { papel, id } ou null; nunca PIN nem nome
  navegador jsonb,                                       -- { userAgent, idioma, tela, janela, online }
  console_erros jsonb not null default '[]'::jsonb,      -- últimos 10 { nivel, texto, ... }, sem e-mail (A5)
  versao_app text,
  status text not null default 'novo',                  -- novo | visto | resolvido (docs/teste-nuvem/LEIA-ME.md)
  nota text                                              -- livre, preenchida à mão
);

-- ---------- 2. Tabela que já existe: completa o que faltar (não muda tipo de coluna existente) ----------
alter table public.terra_relatos_erro add column if not exists id uuid default gen_random_uuid();
alter table public.terra_relatos_erro add column if not exists criado_em timestamptz default now();
alter table public.terra_relatos_erro add column if not exists user_id uuid;
alter table public.terra_relatos_erro add column if not exists descricao text;
alter table public.terra_relatos_erro add column if not exists tela text;
alter table public.terra_relatos_erro add column if not exists url text;
alter table public.terra_relatos_erro add column if not exists perfil jsonb;
alter table public.terra_relatos_erro add column if not exists navegador jsonb;
alter table public.terra_relatos_erro add column if not exists console_erros jsonb default '[]'::jsonb;
alter table public.terra_relatos_erro add column if not exists versao_app text;
alter table public.terra_relatos_erro add column if not exists status text default 'novo';
alter table public.terra_relatos_erro add column if not exists nota text;

-- valores padrão que o app espera do banco (refazer não muda nada)
alter table public.terra_relatos_erro alter column id set default gen_random_uuid();
alter table public.terra_relatos_erro alter column criado_em set default now();
alter table public.terra_relatos_erro alter column user_id set default auth.uid();  -- [CONFIRMAR]
alter table public.terra_relatos_erro alter column console_erros set default '[]'::jsonb;
alter table public.terra_relatos_erro alter column status set default 'novo';

-- status só com os três valores combinados. "not valid": linhas antigas não são conferidas (nada falha
-- por causa delas); as novas e as alteradas, sim. [CONFIRMAR] se a tabela real já tem outra regra.
alter table public.terra_relatos_erro drop constraint if exists terra_relatos_erro_status_valido;
alter table public.terra_relatos_erro add constraint terra_relatos_erro_status_valido
  check (status in ('novo', 'visto', 'resolvido')) not valid;

create index if not exists terra_relatos_erro_criado_idx on public.terra_relatos_erro (criado_em desc);

comment on table public.terra_relatos_erro is
  'Relatos do botão "Registrar erro" (fase de teste). O app só insere; a leitura é pelo painel do Supabase.';

-- ---------- 3. Permissões e RLS ----------
alter table public.terra_relatos_erro enable row level security;

-- anon (sem login) não chega aqui; o botão só existe depois do login da equipe
revoke all on public.terra_relatos_erro from anon;
grant insert on public.terra_relatos_erro to authenticated;

-- quem insere: só membro da equipe, e a linha fica com o próprio usuário (user_id vem do padrão auth.uid())
drop policy if exists terra_relatos_erro_inserir on public.terra_relatos_erro;
create policy terra_relatos_erro_inserir on public.terra_relatos_erro
  for insert to authenticated
  with check ((select public.is_team_member()) and user_id is not distinct from (select auth.uid()));

-- quem lê: NINGUÉM pelo app (não há tela de leitura, item C18). O Vinicius lê pelo painel/conector do
-- Supabase, que não passa pelo RLS. [CONFIRMAR] se a tabela real tem uma política de leitura para a
-- equipe: este arquivo NÃO a cria e NÃO a apaga.

commit;
