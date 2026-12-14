// Esquema do Supabase (supabase/migrations/001_esquema.sql) num Postgres em memória (PGlite), com imitações
// mínimas do que o Supabase fornece: auth.users, auth.uid(), papéis anon/authenticated e storage.
// Não acessa o Supabase real.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const SCHEMA = await readFile(new URL("../supabase/migrations/001_esquema.sql", import.meta.url), "utf8");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const INTRUDER = "22222222-2222-4222-8222-222222222222";

const SUPABASE_STUBS = `
create role anon nologin;
create role authenticated nologin;
grant usage on schema public to anon, authenticated;
-- no Supabase, tabelas e funções novas em public já nascem liberadas para anon/authenticated;
-- o esquema precisa revogar isso por conta própria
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
grant select, insert, update, delete on storage.objects to authenticated;
grant usage, select on sequence storage.objects_id_seq to authenticated;
insert into auth.users values ('${MEMBRO}', 'equipe@exemplo.com'), ('${INTRUDER}', 'intruso@exemplo.com');
`;

async function createDatabase() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  await db.exec(SCHEMA);
  await db.exec(SCHEMA); // o arquivo precisa poder rodar de novo sem erro
  assert.equal((await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe TERRA') as r")).rows[0].r, "ok: equipe@exemplo.com agora pode entrar.");
  return db;
}

/** Roda fn como o papel dado (e o usuário dado), sempre voltando a administrador depois. */
async function as(db, role, userId, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId ?? ""}', false); set role ${role};`);
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
}
const membro = (db, fn) => as(db, "authenticated", MEMBRO, fn);
const intruder = (db, fn) => as(db, "authenticated", INTRUDER, fn);
const anon = (db, fn) => as(db, "anon", null, fn);
const rows = async (db, sql, params) => (await db.query(sql, params)).rows;

let db;
test.before(async () => { db = await createDatabase(); });

test("aplicar o esquema duas vezes não duplica nada", async () => {
  assert.equal((await rows(db, "select count(*)::int as n from storage.buckets where id = 'special-achievements'"))[0].n, 1);
  assert.equal((await rows(db, "select count(*)::int as n from public.team_members"))[0].n, 1);
});

test("anon não lê nem grava nada", async () => {
  await db.exec(`insert into public.app_documents (key, value) values ('terra-anon-check', '{"a":1}')`);
  for (const sql of ["select * from public.app_documents", "select * from public.workout_history_entries", "select * from public.team_members", "select * from public.v_practitioners"]) {
    await assert.rejects(() => anon(db, () => rows(db, sql)), /permission denied/, sql);
  }
  await assert.rejects(() => anon(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-anon', '1')`)), /permission denied/);
});

test("usuário fora de team_members não lê nem grava", async () => {
  await db.exec(`insert into public.app_documents (key, value) values ('terra-intruder-check', '{"a":1}') on conflict do nothing`);
  assert.deepEqual(await intruder(db, () => rows(db, "select key from public.app_documents")), []);
  assert.deepEqual(await intruder(db, () => rows(db, "select * from public.team_members")), []);
  await assert.rejects(() => intruder(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-intruso', '1')`)), /row-level security/);
  await assert.rejects(() => intruder(db, () => db.exec(`insert into public.workout_history_entries (id, practitioner_name, workout_id, workout_name, letter, completed_date, completed_at, entry)
    values ('x', 'Ana', 'w', 'Treino', 'A', '2026-09-01', '2026-09-01T10:00:00Z', '{}')`)), /row-level security/);
});

test("membro grava e lê; o membro enxerga a própria linha em team_members", async () => {
  await membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-planos-ciclo', '{"Ana":{"totalCycles":2}}')`));
  const [doc] = await membro(db, () => rows(db, "select key, value, version, updated_by from public.app_documents where key = 'terra-planos-ciclo'"));
  assert.deepEqual(doc.value, { Ana: { totalCycles: 2 } });
  assert.equal(doc.version, 1);
  assert.equal(doc.updated_by, MEMBRO);
  assert.deepEqual((await membro(db, () => rows(db, "select user_id from public.team_members"))).map((r) => r.user_id), [MEMBRO]);
});

test("UPDATE com versão errada falha com version_conflict (40001); com a certa, passa", async () => {
  await membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-registro-frequencia', '[]')`));
  await assert.rejects(
    () => membro(db, () => db.exec(`update public.app_documents set value = '[1]', version = 5 where key = 'terra-registro-frequencia'`)),
    (error) => error.code === "40001" && /version_conflict/.test(error.message),
  );
  await assert.rejects(() => membro(db, () => db.exec(`update public.app_documents set value = '[1]' where key = 'terra-registro-frequencia'`)), /version_conflict/, "sem mudar a versão também é conflito");
  await membro(db, () => db.exec(`update public.app_documents set value = '[1]', version = 2 where key = 'terra-registro-frequencia'`));
  const [doc] = await membro(db, () => rows(db, "select value, version from public.app_documents where key = 'terra-registro-frequencia'"));
  assert.deepEqual([doc.value, doc.version], [[1], 2]);
  // a condição "where version = v" do app faz a segunda gravação concorrente não achar a linha
  const res = await membro(db, () => db.query(`update public.app_documents set value = '[9]', version = 2 where key = 'terra-registro-frequencia' and version = 1 returning key`));
  assert.equal(res.rows.length, 0);
});

test("a versão anterior é guardada e a poda mantém 30", async () => {
  await membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-exercicios-notas', '{"n":0}')`));
  for (let version = 1; version <= 35; version++) {
    await membro(db, () => db.exec(`update public.app_documents set value = '{"n":${version}}', version = ${version + 1} where key = 'terra-exercicios-notas'`));
  }
  const versions = await membro(db, () => rows(db, "select version, value from public.app_document_versions where key = 'terra-exercicios-notas' order by version"));
  assert.equal(versions.length, 30);
  assert.deepEqual([versions[0].version, versions.at(-1).version], [6, 35]);
  assert.deepEqual(versions.at(-1).value, { n: 34 });
  await assert.rejects(() => membro(db, () => db.exec(`insert into public.app_document_versions (key, version, value) values ('terra-x', 1, '1')`)), /permission denied|row-level security/, "o histórico de versões é só leitura para o app (barrado pela permissão ou, no Supabase, pelo RLS sem política de escrita)");
});

test("app_documents recusa a chave do histórico e chaves fora do padrão", async () => {
  await assert.rejects(() => membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-workout-history', '{}')`)), /app_documents_no_history/);
  await assert.rejects(() => membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-historico-treinos', '{}')`)), /app_documents_no_history/);
  for (const key of ["outra-chave", "rpg-terra-Maiuscula", "terra-Maiuscula", "special-achievements/Errado", "rpg-terra-", "terra-", "xterra-a"]) {
    await assert.rejects(() => membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('${key}', '{}')`)), /app_documents_key_format/, key);
  }
  await membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('special-achievements/definitions', '[]')`));
});

test("v_practitioners não expõe o PIN", async () => {
  await membro(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-alunos', '[{"id":"p1","name":"Ana","pin":"1234","level":"3"}]')`));
  const [row] = await membro(db, () => rows(db, "select * from public.v_practitioners"));
  assert.equal(row.name, "Ana");
  assert.equal(row.level, 3);
  assert.equal(row.profile.pin, undefined);
  assert.doesNotMatch(JSON.stringify(row), /1234/);
});

const historicoInsert = (id, date, load, practitioner = "Ana") => `insert into public.workout_history_entries
  (id, practitioner_id, practitioner_name, workout_id, workout_name, letter, completed_date, completed_at, entry)
  values ('${id}', 'p1', '${practitioner}', 'w1', 'Treino A', 'A', '${date}', '${date}T10:00:00Z',
  '{"blocks":[{"name":"Bloco 1","exercises":[{"exerciseId":"e1","name":"Agachamento","repetitions":"10","load":"${load}"}]}]}')`;

test("v_exercise_loads lê '83,5 kg' como 83.5 e carga vazia como nulo", async () => {
  await membro(db, () => db.exec(historicoInsert("load-1", "2026-09-01", "83,5 kg")));
  await membro(db, () => db.exec(historicoInsert("load-2", "2026-09-02", "")));
  const cargas = await membro(db, () => rows(db, "select history_id, load_text, load_number::text as n from public.v_exercise_loads where history_id like 'load-%' order by history_id"));
  assert.deepEqual(cargas.map((r) => [r.history_id, r.load_text, r.n]), [["load-1", "83,5 kg", "83.5"], ["load-2", null, null]]);
});

test("v_attendance conta 1 dia para 2 treinos no mesmo dia; soft delete sai da frequência", async () => {
  await membro(db, () => db.exec(historicoInsert("att-1", "2026-10-01", "10 kg", "Bia")));
  await membro(db, () => db.exec(historicoInsert("att-2", "2026-10-01", "12 kg", "Bia")));
  const before = await membro(db, () => rows(db, "select completed_date::text as d, workouts_that_day::int as n from public.v_attendance where practitioner_name = 'Bia'"));
  assert.deepEqual(before, [{ d: "2026-10-01", n: 2 }]);
  await membro(db, () => db.exec("update public.workout_history_entries set deleted_at = now() where id in ('att-1', 'att-2')"));
  assert.deepEqual(await membro(db, () => rows(db, "select * from public.v_attendance where practitioner_name = 'Bia'")), []);
  assert.deepEqual(await membro(db, () => rows(db, "select * from public.v_exercise_loads where history_id like 'att-%'")), []);
  assert.equal((await membro(db, () => rows(db, "select count(*)::int as n from public.workout_history_entries where id like 'att-%'")))[0].n, 2, "soft delete não apaga a linha");
});

test("membro não executa add_team_member", async () => {
  await assert.rejects(() => membro(db, () => rows(db, "select public.add_team_member('intruso@exemplo.com', 'x')")), /permission denied/);
  await assert.rejects(() => anon(db, () => rows(db, "select public.add_team_member('intruso@exemplo.com', 'x')")), /permission denied/);
  assert.equal((await rows(db, `select count(*)::int as n from public.team_members where user_id = '${INTRUDER}'`))[0].n, 0);
});

test("membro sobe objeto no bucket e intruso não", async () => {
  await membro(db, () => db.exec(`insert into storage.objects (bucket_id, name) values ('special-achievements', 'conquista.png')`));
  assert.equal((await membro(db, () => rows(db, "select name from storage.objects"))).length, 1);
  await assert.rejects(() => intruder(db, () => db.exec(`insert into storage.objects (bucket_id, name) values ('special-achievements', 'intruso.png')`)), /row-level security/);
  assert.deepEqual(await intruder(db, () => rows(db, "select name from storage.objects")), []);
  const [bucket] = await rows(db, "select public from storage.buckets where id = 'special-achievements'");
  assert.equal(bucket.public, false);
});
