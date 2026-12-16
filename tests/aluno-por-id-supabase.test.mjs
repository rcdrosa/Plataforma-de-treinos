// supabase/migrations/003_aluno_por_id.sql num Postgres em memória (PGlite), partindo do 001 como foi aplicado
// no Supabase real (tests/fixtures) + o 002. Não acessa o Supabase real. (Parte B do lote regras-ricardo-lgpd)
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const APLICADO = await readFile(new URL("./fixtures/supabase-001-aplicado-2026-12-12.sql", import.meta.url), "utf8");
const M002 = await readFile(new URL("../supabase/migrations/002_terminologia.sql", import.meta.url), "utf8");
const M003 = await readFile(new URL("../supabase/migrations/003_aluno_por_id.sql", import.meta.url), "utf8");
const MEMBRO = "11111111-1111-4111-8111-111111111111";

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
insert into auth.users values ('${MEMBRO}', 'equipe@exemplo.com');
`;

async function as(db, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${MEMBRO}', false); set role authenticated;`);
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
}
const rows = async (db, sql) => (await db.query(sql)).rows;
const linha = (id, practitionerId, nome) => `insert into public.workout_history_entries
  (id, practitioner_id, practitioner_name, workout_id, workout_name, letter, completed_date, completed_at, entry)
  values ('${id}', ${practitionerId === null ? "null" : `'${practitionerId}'`}, '${nome}', 'w1', 'Treino A', 'A', '2026-08-01',
  '2026-08-01T10:00:00Z', '{"id":"${id}","studentId":${practitionerId === null ? "null" : `"${practitionerId}"`},"studentName":"${nome}"}')`;

async function bancoComHistoricoAntigo() {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  await db.exec(M002);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await as(db, async () => {
    await db.exec(`insert into public.app_documents (key, value) values ('terra-alunos', '${JSON.stringify([
      { id: "practitioner-ana", name: "Ana" },
      { id: "practitioner-bia-1", name: "Bia" },
      { id: "practitioner-bia-2", name: "Bia" },
      { id: "practitioner-caio", name: "Caio" },
    ])}')`);
    for (const sql of [
      linha("h-nome-no-id", "Ana", "Ana"),          // app antigo: o NOME no lugar do id
      linha("h-sem-id", null, "Ana"),               // sem id nenhum
      linha("h-ok", "practitioner-caio", "Caio"),   // já certo
      linha("h-repetido", "Bia", "Bia"),            // nome de dois alunos: não adivinha
      linha("h-sumiu", "Zeca", "Zeca"),             // aluno que não existe mais
      linha("h-id-desconhecido", "practitioner-velho", "Velho"), // tem cara de id: não mexe
    ]) await db.exec(sql);
  });
  return db;
}
const porId = async (db) => Object.fromEntries((await rows(db, "select id, practitioner_id, practitioner_name, entry from public.workout_history_entries order by id"))
  .map((r) => [r.id, { practitionerId: r.practitioner_id, nome: r.practitioner_name, entry: r.entry }]));

test("003 troca o nome pelo id só quando um único aluno tem o nome; o resto fica como estava; rodar de novo não muda nada", async () => {
  const db = await bancoComHistoricoAntigo();
  const antes = await porId(db);
  await db.exec(M003);
  const depois = await porId(db);
  assert.equal(depois["h-nome-no-id"].practitionerId, "practitioner-ana");
  assert.equal(depois["h-sem-id"].practitionerId, "practitioner-ana");
  assert.equal(depois["h-ok"].practitionerId, "practitioner-caio");
  assert.equal(depois["h-repetido"].practitionerId, "Bia", "nome repetido: não adivinha");
  assert.equal(depois["h-sumiu"].practitionerId, "Zeca", "aluno inexistente: fica");
  assert.equal(depois["h-id-desconhecido"].practitionerId, "practitioner-velho");
  for (const id of Object.keys(antes)) {
    assert.equal(depois[id].nome, antes[id].nome, `${id}: o nome (rótulo) não muda`);
    assert.deepEqual(depois[id].entry, antes[id].entry, `${id}: o registro completo não é alterado`);
  }
  await db.exec(M003);
  assert.deepEqual(await porId(db), depois, "idempotente");
});

test("003 mantém o nome obrigatório (rótulo) e o índice por id; o time continua lendo e gravando com o id", async () => {
  const db = await bancoComHistoricoAntigo();
  await db.exec(M003);
  const colunas = Object.fromEntries((await rows(db, `select column_name, is_nullable from information_schema.columns
    where table_schema = 'public' and table_name = 'workout_history_entries' and column_name in ('practitioner_id', 'practitioner_name')`))
    .map((r) => [r.column_name, r.is_nullable]));
  assert.deepEqual(colunas, { practitioner_id: "YES", practitioner_name: "NO" });
  const indices = (await rows(db, "select indexdef from pg_indexes where tablename = 'workout_history_entries'")).map((r) => r.indexdef);
  assert.ok(indices.some((def) => /workout_history_practitioner_idx/.test(def) && /\(practitioner_id, completed_at DESC\)/.test(def)), indices.join("\n"));
  await as(db, () => db.exec(linha("h-novo", "practitioner-caio", "Caio")));
  const lidos = await as(db, () => rows(db, "select id from public.workout_history_entries where practitioner_id = 'practitioner-caio' order by id"));
  assert.deepEqual(lidos.map((r) => r.id), ["h-novo", "h-ok"]);
  await assert.rejects(() => as(db, () => db.exec(`insert into public.workout_history_entries
    (id, practitioner_id, practitioner_name, workout_id, workout_name, letter, completed_date, completed_at, entry)
    values ('h-sem-nome', 'practitioner-caio', null, 'w1', 'Treino A', 'A', '2026-08-01', '2026-08-01T10:00:00Z', '{}')`)), /null value/);
});
