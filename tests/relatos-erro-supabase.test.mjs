// supabase/migrations/004_relatos_erro.sql (item D5) num Postgres em memória (PGlite), partindo do 001 como foi
// aplicado no Supabase real (tests/fixtures) + 002 + 003. Não acessa o Supabase real.
// Confere: rodar duas vezes seguidas não dá erro (idempotente); a equipe insere o relato do jeito que o app manda
// (montarRelato) e o banco completa id, data, usuário e status; quem não é da equipe e quem não fez login não
// inserem; pelo app ninguém lê; numa tabela antiga incompleta (como a criada à mão) as colunas que faltam entram
// sem apagar as linhas que já existem.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { montarRelato } from "../src/funcionalidades/relatos/montar-relato.mjs";

const APLICADO = await readFile(new URL("./fixtures/supabase-001-aplicado-2026-12-12.sql", import.meta.url), "utf8");
const M002 = await readFile(new URL("../supabase/migrations/002_terminologia.sql", import.meta.url), "utf8");
const M003 = await readFile(new URL("../supabase/migrations/003_aluno_por_id.sql", import.meta.url), "utf8");
const M004 = await readFile(new URL("../supabase/migrations/004_relatos_erro.sql", import.meta.url), "utf8");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const ESTRANHO = "22222222-2222-4222-8222-222222222222";

const STUBS = `
create role anon nologin;
create role authenticated nologin;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key, email text not null);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create schema storage;
grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id bigserial primary key, bucket_id text references storage.buckets(id), name text not null);
alter table storage.objects enable row level security;
insert into auth.users values ('${MEMBRO}', 'equipe@exemplo.com'), ('${ESTRANHO}', 'outro@exemplo.com');
`;

async function como(db, papel, usuario, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${usuario || ""}', false); set role ${papel};`);
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
}
const rows = async (db, sql, params) => (await db.query(sql, params)).rows;

async function banco({ tabelaAntiga = false } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  await db.exec(M002);
  await db.exec(M003);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  if (tabelaAntiga) {
    // como uma tabela criada à mão, só com parte das colunas e já com um relato
    await db.exec(`create table public.terra_relatos_erro (id uuid primary key default gen_random_uuid(), criado_em timestamptz not null default now(), descricao text not null, tela text);
      insert into public.terra_relatos_erro (id, descricao, tela) values ('1c7bee1d-0000-4000-8000-000000000000', 'relato antigo', 'Treinos');`);
  }
  return db;
}

// o relato exatamente como o app monta (sem e-mail no console: A5)
const relato = montarRelato({
  descricao: "o botão não respondeu",
  href: "https://exemplo.com/aluno/practitioner-carlos?pin=1234",
  titulo: "Treino de hoje",
  perfil: { papel: "practitioner", id: "practitioner-carlos" },
  navegador: { userAgent: "teste", idioma: "pt-BR", tela: "1x1", janela: "1x1", online: true },
  consoleErros: [{ nivel: "error", texto: "falhou para ana@exemplo.com" }],
  versao: "teste-1",
});
const colunas = Object.keys(relato);
const inserir = (db) => db.query(
  `insert into public.terra_relatos_erro (${colunas.join(", ")}) values (${colunas.map((_, i) => `$${i + 1}`).join(", ")})`,
  colunas.map((c) => (relato[c] !== null && typeof relato[c] === "object" ? JSON.stringify(relato[c]) : relato[c])),
);

test("004 roda duas vezes seguidas sem erro e a equipe grava o relato como o app manda; o banco completa o resto", async () => {
  const db = await banco();
  await db.exec(M004);
  await db.exec(M004);
  await como(db, "authenticated", MEMBRO, () => inserir(db));
  const [linha] = await rows(db, "select * from public.terra_relatos_erro");
  assert.match(linha.id, /^[0-9a-f-]{36}$/);
  assert.ok(linha.criado_em instanceof Date);
  assert.equal(linha.user_id, MEMBRO);
  assert.equal(linha.status, "novo");
  assert.equal(linha.nota, null);
  assert.equal(linha.descricao, "o botão não respondeu");
  assert.deepEqual(linha.perfil, { papel: "practitioner", id: "practitioner-carlos" });
  assert.equal(linha.console_erros[0].texto, "falhou para [e-mail removido]");
  assert.ok(!linha.url.includes("1234"), "o PIN do endereço já chega mascarado");
  const tipos = Object.fromEntries((await rows(db, `select column_name, data_type from information_schema.columns
    where table_schema = 'public' and table_name = 'terra_relatos_erro'`)).map((r) => [r.column_name, r.data_type]));
  assert.deepEqual(tipos, {
    id: "uuid", criado_em: "timestamp with time zone", user_id: "uuid", descricao: "text", tela: "text", url: "text",
    perfil: "jsonb", navegador: "jsonb", console_erros: "jsonb", versao_app: "text", status: "text", nota: "text",
  });
});

test("004: sem login ou fora da equipe não insere; pelo app ninguém lê; status fora da lista é recusado", async () => {
  const db = await banco();
  await db.exec(M004);
  await assert.rejects(() => como(db, "anon", null, () => inserir(db)), /permission denied|row-level security/);
  await assert.rejects(() => como(db, "authenticated", ESTRANHO, () => inserir(db)), /row-level security/);
  await assert.rejects(() => como(db, "authenticated", MEMBRO, () => db.exec(
    `insert into public.terra_relatos_erro (descricao, user_id) values ('em nome de outro', '${ESTRANHO}')`)), /row-level security/);
  await como(db, "authenticated", MEMBRO, () => inserir(db));
  const lidos = await como(db, "authenticated", MEMBRO, () => rows(db, "select id from public.terra_relatos_erro").catch(() => []));
  assert.deepEqual(lidos, [], "o app não lê relatos (C18: sem tela de leitura)");
  await assert.rejects(() => db.exec("update public.terra_relatos_erro set status = 'qualquer'"), /terra_relatos_erro_status_valido/);
  await db.exec("update public.terra_relatos_erro set status = 'visto', nota = 'conferido'");
});

test("004 numa tabela antiga incompleta: acrescenta as colunas que faltam e não perde o relato que já existia", async () => {
  const db = await banco({ tabelaAntiga: true });
  await db.exec(M004);
  await db.exec(M004);
  const [antigo] = await rows(db, "select descricao, tela, status, console_erros from public.terra_relatos_erro");
  assert.deepEqual(antigo, { descricao: "relato antigo", tela: "Treinos", status: "novo", console_erros: [] });
  await como(db, "authenticated", MEMBRO, () => inserir(db));
  assert.equal((await rows(db, "select count(*)::int as n from public.terra_relatos_erro"))[0].n, 2);
  assert.equal((await rows(db, "select user_id from public.terra_relatos_erro where descricao = 'o botão não respondeu'"))[0].user_id, MEMBRO);
});
