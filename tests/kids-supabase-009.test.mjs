// supabase/migrations/009_kids_mapas_baus.sql (M-20261225-02: mapas por treino e lugares dos baús numa lista privada)
// num Postgres em memória (PGlite), partindo do 001 como foi aplicado (tests/fixtures) + 002 … 008. NÃO acessa o
// Supabase real e NÃO aplica nada lá. Só dados INVENTADOS. Confere:
//   - roda duas vezes; só comandos que não apagam (nada de drop, delete, truncate, rename nem update de linhas);
//   - os treinos que existiam ficam com os 4 mapas; a coluna recusa mapa desconhecido e lista vazia;
//   - a equipe lê, cria e edita kids_lugares_reais e muda bau_pos; ninguém apaga; a senha tem de 1 a 12 caracteres;
//   - quem não é da equipe (logado) e anon NÃO leem a lista (nem gravam), nem mudam bau_pos;
//   - a política e a coluna do 007 (arquivado) continuam valendo; o nome da criança continua sem edição.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const APLICADO = await ler("./fixtures/supabase-001-aplicado-2026-12-12.sql");
const ANTERIORES = await Promise.all(["002_terminologia", "003_aluno_por_id", "004_relatos_erro", "005_kids", "006_kids_admin", "007_kids_arquivar_excluir", "008_kids_blocos"].map((n) => ler(`../supabase/migrations/${n}.sql`)));
const M009 = await ler("../supabase/migrations/009_kids_mapas_baus.sql");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const ESTRANHO = "22222222-2222-4222-8222-222222222222";

// os mesmos stubs do teste do 005 … 008: papéis, auth.uid() e o privilégio padrão do Supabase (amplo para anon)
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
const falha = async (promessa, codigo) => { await assert.rejects(promessa, (e) => (codigo ? e.code === codigo : true)); };

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = ID(1), T_ANTIGO = ID(21);

/** Banco como está hoje (001 … 008) com uma criança e um treino; e então o 009. */
async function banco({ aplicar009 = true } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  for (const sql of ANTERIORES) await db.exec(sql);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await db.query("insert into public.kids_praticantes (id, nome, personagem, temporada) values ($1, 'Ana', 'unicornio', 1)", [ANA]);
  await db.query("insert into public.kids_treinos (id, nome, nevoa, itens) values ($1, 'Treino antigo', 15, '[]'::jsonb)", [T_ANTIGO]);
  if (aplicar009) await db.exec(M009);
  return db;
}
const inventado = (n) => [`lugar inventado ${n}`, `charada inventada ${n}`, String(10 + n), n];
const inserirLugar = (db, [lugar, charada, senha, ordem]) => db.query("insert into public.kids_lugares_reais (lugar, charada, senha, ordem) values ($1, $2, $3, $4)", [lugar, charada, senha, ordem]);

test("009 roda duas vezes seguidas; só comandos que não apagam; anon e public sem nada na tabela nova", async () => {
  const db = await banco();
  await db.exec(M009);
  const semComentario = M009.replace(/--.*$/gm, "");
  const semRevoke = semComentario.replace(/\brevoke\b[^;]*;/gi, "");
  for (const proibido of [/\bdrop\b/i, /\bdelete\b/i, /\btruncate\b/i, /\brename\b/i, /\bupdate\s+public\./i, /\binsert\s+into\b/i, /\bto\s+anon\b/i, /\bto\s+public\b/i, /\bcreate\s+or\s+replace\b/i]) {
    assert.doesNotMatch(semRevoke, proibido, String(proibido));
  }
  const revokes = (semComentario.match(/\brevoke\b[^;]*;/gi) ?? []).map((r) => r.replace(/\s+/g, " ").trim());
  assert.deepEqual(revokes, [
    "revoke all on public.kids_lugares_reais from public, anon;",
    "revoke delete, truncate, references, trigger on public.kids_lugares_reais from authenticated;",
  ]);
  const direitos = await linhas(db, `select
    has_table_privilege('anon', 'public.kids_lugares_reais', 'select') as anon_le,
    has_table_privilege('anon', 'public.kids_lugares_reais', 'insert') as anon_cria,
    has_table_privilege('authenticated', 'public.kids_lugares_reais', 'select') as aut_le,
    has_table_privilege('authenticated', 'public.kids_lugares_reais', 'delete') as aut_apaga,
    has_column_privilege('authenticated', 'public.kids_praticantes', 'bau_pos', 'update') as aut_pos,
    has_column_privilege('authenticated', 'public.kids_praticantes', 'nome', 'update') as aut_nome,
    has_column_privilege('anon', 'public.kids_praticantes', 'bau_pos', 'update') as anon_pos`);
  assert.deepEqual(direitos[0], { anon_le: false, anon_cria: false, aut_le: true, aut_apaga: false, aut_pos: true, aut_nome: false, anon_pos: false });
  const rls = await linhas(db, "select relrowsecurity from pg_class where oid = 'public.kids_lugares_reais'::regclass");
  assert.equal(rls[0].relrowsecurity, true);
  const politicas = await linhas(db, "select tablename, policyname, cmd, roles::text as roles, qual, with_check from pg_policies where schemaname = 'public' and (tablename = 'kids_lugares_reais' or policyname like 'kids_praticantes_%') order by 1, 2");
  assert.deepEqual(politicas.map((p) => `${p.tablename}.${p.policyname}:${p.cmd}:${p.roles}`), [
    "kids_lugares_reais.kids_lugares_reais_cria:INSERT:{authenticated}",
    "kids_lugares_reais.kids_lugares_reais_edita:UPDATE:{authenticated}",
    "kids_lugares_reais.kids_lugares_reais_le:SELECT:{authenticated}",
    "kids_praticantes.kids_praticantes_arquiva:UPDATE:{authenticated}",
    "kids_praticantes.kids_praticantes_bau_pos:UPDATE:{authenticated}",
    "kids_praticantes.kids_praticantes_cadastra:INSERT:{authenticated}",
    "kids_praticantes.kids_praticantes_le:SELECT:{authenticated}",
  ]);
  for (const p of politicas) for (const c of [p.qual, p.with_check]) if (c) assert.match(c, /is_team_member\(\)/, `${p.policyname}: só a equipe`);
  await db.close();
});

test("os treinos que existiam ficam com os 4 mapas; a coluna recusa mapa desconhecido e lista vazia", async () => {
  const db = await banco();
  const [t] = await linhas(db, "select biomas from public.kids_treinos where id = $1", [T_ANTIGO]);
  assert.deepEqual(t.biomas, ["gelo", "floresta", "deserto", "pantano"]);
  await equipe(db, () => db.query("update public.kids_treinos set biomas = '{gelo,pantano}' where id = $1", [T_ANTIGO]));
  assert.deepEqual((await linhas(db, "select biomas from public.kids_treinos where id = $1", [T_ANTIGO]))[0].biomas, ["gelo", "pantano"]);
  await equipe(db, () => falha(db.query("update public.kids_treinos set biomas = '{lua}' where id = $1", [T_ANTIGO]), "23514"));
  await equipe(db, () => falha(db.query("update public.kids_treinos set biomas = '{}' where id = $1", [T_ANTIGO]), "23514"));
  await db.close();
});

test("a equipe lê, cria e edita a lista e muda bau_pos; ninguém apaga; a senha tem de 1 a 12 caracteres sem espaço nas pontas", async () => {
  const db = await banco();
  await equipe(db, async () => {
    await inserirLugar(db, inventado(1));
    await inserirLugar(db, inventado(2));
    const lidos = await linhas(db, "select lugar, senha, ordem, ativo from public.kids_lugares_reais order by ordem");
    assert.deepEqual(lidos.map((l) => [l.lugar, l.senha, l.ordem, l.ativo]), [["lugar inventado 1", "11", 1, true], ["lugar inventado 2", "12", 2, true]]);
    await db.query("update public.kids_lugares_reais set ativo = false where ativo = true"); // «Trocar a lista»
    assert.equal((await linhas(db, "select count(*)::int as n from public.kids_lugares_reais where ativo")).at(0).n, 0);
    await falha(db.query("delete from public.kids_lugares_reais"), "42501");
    await falha(inserirLugar(db, ["x", "y", "1234567890123", 3]), "23514");
    await falha(inserirLugar(db, ["x", "y", " 12", 3]), "23514");
    await falha(inserirLugar(db, ["x", "y", "", 3]), "23514");
    await inserirLugar(db, ["x", "y", "123456789012", 3]);
    await db.query("update public.kids_praticantes set bau_pos = 7 where id = $1", [ANA]);
    await falha(db.query("update public.kids_praticantes set bau_pos = -1 where id = $1", [ANA]), "23514");
    await falha(db.query("update public.kids_praticantes set nome = 'Outra' where id = $1", [ANA]), "42501");
    await db.query("update public.kids_praticantes set arquivado = true where id = $1", [ANA]); // o 007 continua valendo
  });
  const [ana] = await linhas(db, "select nome, bau_pos, arquivado from public.kids_praticantes where id = $1", [ANA]);
  assert.deepEqual(ana, { nome: "Ana", bau_pos: 7, arquivado: true });
  assert.equal((await linhas(db, "select count(*)::int as n from public.kids_lugares_reais")).at(0).n, 3, "nada apagado");
  await db.close();
});

test("duas importações ao mesmo tempo não misturam listas: a mesma ordem não fica ativa duas vezes; criado_em nunca vazio", async () => {
  // revisor novo do PR (26/12/2026): em dois aparelhos, «Trocar a lista» ao mesmo tempo deixava as duas listas ativas,
  // misturadas. Com o índice único, a 2ª inserção falha e o app devolve o erro (a 1ª lista fica).
  const db = await banco();
  await equipe(db, async () => {
    await inserirLugar(db, inventado(1));
    await falha(inserirLugar(db, ["outro lugar inventado", "outra charada", "99", 1]), "23505");
    await db.query("update public.kids_lugares_reais set ativo = false where ativo = true");
    await inserirLugar(db, ["outro lugar inventado", "outra charada", "99", 1]); // a aposentada pode ter a mesma ordem
    await falha(db.query("insert into public.kids_lugares_reais (lugar, charada, senha, ordem, criado_em) values ('a', 'b', '1', 2, null)"), "23502");
  });
  await db.close();
});

test("quem não é da equipe (logado) e anon: não leem a lista, não gravam nela, não mudam bau_pos", async () => {
  const db = await banco();
  await equipe(db, () => inserirLugar(db, inventado(1)));
  await estranho(db, async () => {
    assert.deepEqual(await linhas(db, "select senha from public.kids_lugares_reais"), [], "a RLS esconde as linhas");
    await falha(inserirLugar(db, inventado(2)), "42501");
    await db.query("update public.kids_lugares_reais set senha = '99'"); // não vê linha: muda nada
    await db.query("update public.kids_praticantes set bau_pos = 5 where id = $1", [ANA]);
  });
  await anonimo(db, async () => {
    await falha(db.query("select senha from public.kids_lugares_reais"), "42501");
    await falha(inserirLugar(db, inventado(3)), "42501");
    await falha(db.query("update public.kids_praticantes set bau_pos = 5 where id = $1", [ANA]), "42501");
  });
  assert.deepEqual((await linhas(db, "select senha from public.kids_lugares_reais")).map((l) => l.senha), ["11"]);
  assert.equal((await linhas(db, "select bau_pos from public.kids_praticantes where id = $1", [ANA]))[0].bau_pos, 0);
  await db.close();
});

test("sem o 009 (o banco de hoje): a tabela e as colunas não existem (o app detecta e usa a demonstração)", async () => {
  const db = await banco({ aplicar009: false });
  await equipe(db, async () => {
    await falha(db.query("select id from public.kids_lugares_reais limit 1"), "42P01");
    await falha(db.query("select biomas from public.kids_treinos limit 1"), "42703");
    await falha(db.query("select bau_pos from public.kids_praticantes limit 1"), "42703");
  });
  await db.close();
});
