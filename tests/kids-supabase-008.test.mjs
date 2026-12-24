// supabase/migrations/008_kids_blocos.sql (Planeta Terrinha, treino em blocos) num Postgres em memória (PGlite),
// partindo do 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005 + 006 + 007. NÃO acessa o Supabase real e
// NÃO aplica nada lá. Confere: roda duas vezes; o único delete continua dentro da função; mesmas garantias do 007
// (security definer, search_path, só a equipe, anon e quem não é da equipe recusados); o exercício aposentado DENTRO
// de um bloco de treino ativo é recusado (pelo id e pelo nome); dentro de bloco de treino arquivado sai; o item plano e
// o antigo continuam recusados; sem o 008 (só o 007), o exercício dentro do bloco sairia (por isso o 008 existe).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const APLICADO = await ler("./fixtures/supabase-001-aplicado-2026-12-12.sql");
const ANTERIORES = await Promise.all(["002_terminologia", "003_aluno_por_id", "004_relatos_erro", "005_kids", "006_kids_admin", "007_kids_arquivar_excluir"].map((n) => ler(`../supabase/migrations/${n}.sql`)));
const M008 = await ler("../supabase/migrations/008_kids_blocos.sql");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const ESTRANHO = "22222222-2222-4222-8222-222222222222";

// os mesmos stubs do teste do 005/006/007: papéis, auth.uid() e o privilégio padrão do Supabase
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
create table storage.objects (id bigserial primary key, bucket_id text references storage.buckets(id), name text not null, tamanho bigint);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant usage on sequence storage.objects_id_seq to anon, authenticated;
insert into auth.users values ('${MEMBRO}', 'equipe@exemplo.com'), ('${ESTRANHO}', 'outro@exemplo.com');
`;

async function como(db, papel, usuario, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${usuario || ""}', false); set role ${papel};`);
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
}
const linhas = async (db, sql, params) => (await db.query(sql, params)).rows;
const equipe = (db, fn) => como(db, "authenticated", MEMBRO, fn);
const estranho = (db, fn) => como(db, "authenticated", ESTRANHO, fn);
const anonimo = (db, fn) => como(db, "anon", null, fn);
const valor = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);
function inserir(db, tabela, linha) {
  const c = Object.keys(linha);
  return db.query(`insert into public.${tabela} (${c.join(", ")}) values (${c.map((_, i) => `$${i + 1}`).join(", ")})`, c.map((k) => valor(linha[k])));
}

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
// todos APOSENTADOS (só o uso em treino decide)
const AGACHA = ID(11), PULO = ID(12), REMADA = ID(13), FLEXAO = ID(14), PRANCHA = ID(15), POLI = ID(16);
const T_BLOCOS = ID(21), T_PLANO = ID(22), T_ANTIGO = ID(23), T_ARQUIVADO = ID(24);
const ex = (id, nome, quantidade = 10) => ({ exercicio_id: id, nome, medida: "repeticoes", quantidade });
const bloco = (series, exercicios, modo = "voltas") => ({ tipo: "bloco", series, modo, exercicios });

/** Banco como estará antes do 008 (001…007) com treinos em blocos, plano e antigo; e então o 008. */
async function banco({ aplicar008 = true } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  for (const sql of ANTERIORES) await db.exec(sql);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await db.exec("delete from public.kids_exercicios"); // a semente do 006
  for (const [id, nome] of [[AGACHA, "Agachamento"], [PULO, "Pulo"], [REMADA, "Remada"], [FLEXAO, "Flexão"], [PRANCHA, "Prancha"], [POLI, "Polichinelo"]]) {
    await inserir(db, "kids_exercicios", { id, nome, medida: "repeticoes", aposentado: true });
  }
  // treino ATIVO em blocos: a Flexão é o 2º exercício do 1º bloco (pelo id); a Prancha está pelo NOME (id nulo)
  await inserir(db, "kids_treinos", { id: T_BLOCOS, nome: "Treino em blocos", nevoa: 15, itens: [
    bloco(3, [ex(null, "Agachamento de outro"), ex(FLEXAO, "Flexão", 12)]),
    bloco(2, [ex(null, "  PRANCHA ", 30)], "sequencia"),
  ] });
  // treino ativo plano (formato de antes dos blocos) e antigo ({ tipo, exercicio, repeticoes })
  await inserir(db, "kids_treinos", { id: T_PLANO, nome: "Treino plano", nevoa: 15, itens: [ex(AGACHA, "Agachamento")] });
  await inserir(db, "kids_treinos", { id: T_ANTIGO, nome: "Treino antigo", nevoa: 15, itens: [{ tipo: "Força", exercicio: " remada ", repeticoes: 8 }] });
  // treino ARQUIVADO em blocos com o Polichinelo
  await inserir(db, "kids_treinos", { id: T_ARQUIVADO, nome: "Treino arquivado", nevoa: 15, arquivado: true, itens: [bloco(2, [ex(POLI, "Polichinelo")])] });
  if (aplicar008) await db.exec(M008);
  return db;
}
const conta = async (db, id) => Number((await linhas(db, "select count(*)::int as n from public.kids_exercicios where id = $1", [id]))[0].n);
const falha = async (promessa, codigo) => { await assert.rejects(promessa, (e) => (codigo ? e.code === codigo : true)); };
const excluir = (db, id) => db.query("select public.kids_excluir_exercicio($1)", [id]);

test("008 roda duas vezes seguidas; o único delete está dentro da função; nada de drop; mesmas garantias do 007", async () => {
  const db = await banco();
  await db.exec(M008);
  const semComentario = M008.replace(/--.*$/gm, "");
  const funcoes = semComentario.match(/\$\$[\s\S]*?\$\$/g) ?? [];
  assert.equal(funcoes.length, 1, "uma função só");
  const fora = semComentario.replace(/create or replace function[\s\S]*?\$\$[\s\S]*?\$\$;/gi, "");
  const revokes = fora.match(/\brevoke\b[^;]*;/gi) ?? [];
  assert.equal(revokes.length, 1);
  assert.match(revokes[0].replace(/\s+/g, " ").trim(), /^revoke all on function public\.kids_excluir_exercicio\(uuid\) from public, anon;$/i);
  const resto = fora.replace(/\brevoke\b[^;]*;/gi, "");
  for (const proibido of [/\bdrop\b/i, /\bdelete\b/i, /\btruncate\b/i, /\brename\b/i, /\bupdate\b/i, /\balter\b/i, /\bgrant\b[^;]*\bdelete\b/i, /\bto\s+anon\b/i, /\bto\s+public\b/i]) {
    assert.doesNotMatch(resto, proibido, String(proibido));
  }
  assert.deepEqual((funcoes[0].match(/\bdelete from public\.[a-z_]+/gi) ?? []).map((d) => d.toLowerCase()), ["delete from public.kids_exercicios"]);
  const fns = await linhas(db, "select proname, prosecdef, proconfig from pg_proc where proname like 'kids_excluir_%' order by 1");
  assert.deepEqual(fns.map((f) => [f.proname, f.prosecdef, f.proconfig]), [["kids_excluir_crianca", true, ["search_path=public"]], ["kids_excluir_exercicio", true, ["search_path=public"]]]);
  const direitos = await linhas(db, "select has_function_privilege('anon', 'public.kids_excluir_exercicio(uuid)', 'execute') as anon, has_function_privilege('authenticated', 'public.kids_excluir_exercicio(uuid)', 'execute') as autenticado");
  assert.deepEqual(direitos[0], { anon: false, autenticado: true });
  await db.close();
});

test("exercício aposentado DENTRO de bloco de treino ativo: recusado (pelo id e pelo nome); de bloco arquivado: sai", async () => {
  const db = await banco();
  await equipe(db, () => falha(excluir(db, FLEXAO), "P0001")); // 2º exercício do 1º bloco, pelo id
  await equipe(db, () => falha(excluir(db, PRANCHA), "P0001")); // dentro do bloco pelo nome "  PRANCHA "
  assert.equal(await conta(db, FLEXAO), 1, "a Flexão ficou");
  assert.equal(await conta(db, PRANCHA), 1, "a Prancha ficou");
  await equipe(db, () => excluir(db, POLI)); // só num bloco de treino ARQUIVADO
  assert.equal(await conta(db, POLI), 0, "o Polichinelo saiu");
  // com o treino em blocos arquivado, a Flexão sai
  await equipe(db, () => db.query("update public.kids_treinos set arquivado = true where id = $1", [T_BLOCOS]));
  await equipe(db, () => excluir(db, FLEXAO));
  assert.equal(await conta(db, FLEXAO), 0);
  assert.equal((await linhas(db, "select itens from public.kids_treinos where id = $1", [T_BLOCOS]))[0].itens[0].exercicios[1].nome, "Flexão", "o treino guarda o nome");
  await db.close();
});

test("o item plano e o antigo continuam recusados; fora da equipe e anon também", async () => {
  const db = await banco();
  await equipe(db, () => falha(excluir(db, AGACHA), "P0001")); // plano, pelo exercicio_id
  await equipe(db, () => falha(excluir(db, REMADA), "P0001")); // antigo, pelo nome " remada "
  await estranho(db, () => falha(excluir(db, PULO), "42501"));
  await anonimo(db, () => falha(excluir(db, PULO), "42501"));
  assert.equal(await conta(db, PULO), 1);
  await equipe(db, () => excluir(db, PULO)); // aposentado e em nenhum treino
  assert.equal(await conta(db, PULO), 0);
  await db.close();
});

test("sem o 008 (só o 007, o banco de hoje): o exercício dentro do bloco SAIRIA; por isso o app também confere", async () => {
  const db = await banco({ aplicar008: false });
  await equipe(db, () => excluir(db, FLEXAO));
  assert.equal(await conta(db, FLEXAO), 0, "a função do 007 não vê dentro do bloco");
  await db.close();
});
