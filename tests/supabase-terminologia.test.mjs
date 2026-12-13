// supabase/migrations/002_terminologia.sql num Postgres em memória (PGlite), partindo do esquema
// EXATAMENTE como foi aplicado no Supabase real em 12/12/2026 (tests/fixtures). Não acessa o Supabase real.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { MAPA_CHAVES } from "../src/compartilhado/armazenamento/mapa-legado.mjs";

const APLICADO = await readFile(new URL("./fixtures/supabase-001-aplicado-2026-12-12.sql", import.meta.url), "utf8");
const ATUAL_001 = await readFile(new URL("../supabase/migrations/001_esquema.sql", import.meta.url), "utf8");
const MIGRACAO = await readFile(new URL("../supabase/migrations/002_terminologia.sql", import.meta.url), "utf8");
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
const doc = async (db, key) => (await rows(db, `select key, value, version from public.app_documents where key = '${key}'`))[0];

/** Banco como o real está hoje: 001 de 12/12 + dados gravados pelo app antigo (com versões > 1). */
async function bancoComoOReal() {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await as(db, async () => {
    await db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-practitioners', '[{"id":"p1","name":"Ana","pin":"1234"}]')`);
    for (let v = 1; v <= 3; v += 1) await db.exec(`update public.app_documents set value = '[{"id":"p1","name":"Ana","pin":"1234","level":"${v}"}]', version = ${v + 1} where key = 'rpg-terra-practitioners'`);
    await db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-exercise-catalog', '[{"id":"e1","name":"Agachamento"}]')`);
    await db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-workout-library', '[{"id":"w1","name":"Treino A","blocks":[]}]')`);
    await db.exec(`insert into public.app_documents (key, value) values ('special-achievements/definitions', '[]')`);
  });
  // antes do 002 o banco real recusa os nomes novos: é por isso que o SQL vem antes do merge
  await assert.rejects(() => as(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-alunos', '[]')`)), /app_documents_key_format/);
  return db;
}

test("002: mapa do SQL é igual ao de src/compartilhado/armazenamento/mapa-legado.mjs (todo documento que vai para a nuvem)", () => {
  const pares = [...MIGRACAO.matchAll(/\('(rpg-terra-[a-z0-9-]+)', '(terra-[a-z0-9-]+)'\)/g)].map((m) => [m[1], m[2]]);
  const esperado = Object.entries(MAPA_CHAVES).filter(([, nova]) => BACKUP_STORAGE_CATALOGO[nova] === "include" && nova !== "terra-historico-treinos");
  assert.deepEqual(pares, esperado);
  assert.equal(pares.length, 27);
});

test("002 copia cada documento para o nome novo com valor e versão iguais, não apaga nada e pode rodar de novo", async () => {
  const db = await bancoComoOReal();
  const antes = await rows(db, "select key, value, version from public.app_documents order by key");
  const versoesAntes = (await rows(db, "select count(*)::int as n from public.app_document_versions"))[0].n;
  await db.exec(MIGRACAO);
  await db.exec(MIGRACAO);
  for (const linha of antes) assert.deepEqual(await doc(db, linha.key), linha, `${linha.key} intacta`);
  const alunos = await doc(db, "terra-alunos");
  assert.equal(alunos.version, 4, "versão preservada");
  assert.deepEqual(alunos.value, (await doc(db, "rpg-terra-practitioners")).value);
  assert.equal((await doc(db, "terra-exercicios-catalogo")).version, 1);
  assert.equal((await doc(db, "special-achievements/definitions")).version, 1);
  assert.equal((await rows(db, "select count(*)::int as n from public.app_documents"))[0].n, antes.length + 3, "3 cópias, nenhuma linha a menos");
  const versoes = await rows(db, "select key, version from public.app_document_versions order by key, version");
  assert.equal(versoes.length, versoesAntes * 2, "as versões anteriores (desfazer) também foram copiadas, uma vez só");
  assert.deepEqual(versoes.filter((v) => v.key === "terra-alunos").map((v) => v.version), [1, 2, 3]);
  // o app novo grava a partir da versão que conhecia
  await as(db, () => db.exec(`update public.app_documents set value = '[]', version = 5 where key = 'terra-alunos' and version = 4`));
  assert.equal((await doc(db, "terra-alunos")).version, 5);
  // RLS e chaves continuam
  await assert.rejects(() => as(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-historico-treinos', '{}')`)), /app_documents_no_history/);
  await assert.rejects(() => as(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-Errada', '{}')`)), /app_documents_key_format/);
  await assert.rejects(() => as(db, () => rows(db, "select * from public.mapa_chaves_legado")), /permission denied/);
});

test("002 espelho de transição: gravação do site antigo chega ao nome novo; se o nome novo já andou, não é tocado", async () => {
  const db = await bancoComoOReal();
  await db.exec(MIGRACAO);
  // site antigo (main) continua gravando o nome antigo
  await as(db, () => db.exec(`update public.app_documents set value = '[{"id":"p1","name":"Ana Paula"}]', version = 5 where key = 'rpg-terra-practitioners'`));
  assert.deepEqual(await doc(db, "terra-alunos"), { key: "terra-alunos", value: [{ id: "p1", name: "Ana Paula" }], version: 5 });
  await as(db, () => db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-cycle-plans', '{"Ana":{"totalCycles":3}}')`));
  assert.deepEqual(await doc(db, "terra-planos-ciclo"), { key: "terra-planos-ciclo", value: { Ana: { totalCycles: 3 } }, version: 1 });
  // o app novo grava o nome novo; depois uma aba antiga grava o nome antigo: o novo não é sobrescrito
  await as(db, () => db.exec(`update public.app_documents set value = '["novo"]', version = 6 where key = 'terra-alunos'`));
  await as(db, () => db.exec(`update public.app_documents set value = '["aba antiga"]', version = 6 where key = 'rpg-terra-practitioners'`));
  assert.deepEqual(await doc(db, "terra-alunos"), { key: "terra-alunos", value: ["novo"], version: 6 });
  assert.deepEqual((await doc(db, "rpg-terra-practitioners")).value, ["aba antiga"], "a gravação antiga fica guardada no nome antigo");
  // chave antiga fora do mapa não gera cópia
  await as(db, () => db.exec(`insert into public.app_documents (key, value) values ('rpg-terra-teste-nuvem', '1')`));
  assert.equal(await doc(db, "terra-teste-nuvem"), undefined);
});

test("002: views passam a ler os nomes novos e o PIN continua fora", async () => {
  const db = await bancoComoOReal();
  await db.exec(MIGRACAO);
  const [p] = await as(db, () => rows(db, "select * from public.v_practitioners"));
  assert.equal(p.name, "Ana");
  assert.doesNotMatch(JSON.stringify(p), /1234/);
  assert.equal((await as(db, () => rows(db, "select name from public.v_exercises")))[0].name, "Agachamento");
  assert.equal((await as(db, () => rows(db, "select name from public.v_workouts")))[0].name, "Treino A");
});

test("001 atualizado + 002 num banco novo dá o mesmo resultado", async () => {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(ATUAL_001);
  await db.exec(MIGRACAO);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await as(db, () => db.exec(`insert into public.app_documents (key, value) values ('terra-alunos', '[{"id":"p2","name":"Bia","pin":"9"}]')`));
  assert.equal((await as(db, () => rows(db, "select name from public.v_practitioners")))[0].name, "Bia");
  const constraint = (await rows(db, "select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'app_documents_key_format'"))[0].d;
  assert.match(constraint, /\^terra-/);
  assert.match(constraint, /\^rpg-terra-/);
});
