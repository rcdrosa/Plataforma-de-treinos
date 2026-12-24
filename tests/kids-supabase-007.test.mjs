// supabase/migrations/007_kids_arquivar_excluir.sql (Planeta Terrinha) num Postgres em memória (PGlite), partindo do
// 001 como foi aplicado (tests/fixtures) + 002 + 003 + 004 + 005 + 006 + dado antigo. NÃO acessa o Supabase real e
// NÃO aplica nada lá. Confere: roda duas vezes; fora das duas funções, nenhum comando apaga; a criança antiga fica
// ativa; a equipe arquiva (só a coluna arquivado), quem não é da equipe e anon não; as duas funções recusam o que não
// está aposentado/arquivado, quem não é da equipe e anon; a criança arquivada sai com histórico, fila e partida; o
// exercício em treino ativo (pelo id ou pelo nome antigo) não sai; a equipe continua sem DELETE direto nas tabelas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const APLICADO = await ler("./fixtures/supabase-001-aplicado-2026-12-12.sql");
const ANTERIORES = await Promise.all(["002_terminologia", "003_aluno_por_id", "004_relatos_erro", "005_kids", "006_kids_admin"].map((n) => ler(`../supabase/migrations/${n}.sql`)));
const M007 = await ler("../supabase/migrations/007_kids_arquivar_excluir.sql");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const ESTRANHO = "22222222-2222-4222-8222-222222222222";

// os mesmos stubs do teste do 005/006: papéis, auth.uid() e o privilégio padrão do Supabase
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
const ANA = ID(1), BETO = ID(2);
const AGACHA = ID(11), PULO = ID(12), REMADA = ID(13);
const T_ATIVO = ID(21), T_ANTIGO = ID(22);
const sessao = (n, crianca) => ({ id: ID(100 + n), praticante_id: crianca, inicio: "2026-12-20T10:00:00Z", fim: "2026-12-20T10:30:00Z", tempo_total_s: 700, tempo_ativo_s: 600, monstros_total: 1, baus_abertos: 2, monstros_derrotados: 1, figurinha: false, missao: {}, resultado: "concluida" });

/** Banco como estará antes do 007 (001…006), com 2 crianças com histórico, fila e partida; e então o 007. */
async function banco({ aplicar007 = true } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  for (const sql of ANTERIORES) await db.exec(sql);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  for (const [id, nome] of [[ANA, "Ana"], [BETO, "Beto"]]) {
    await inserir(db, "kids_praticantes", { id, nome, personagem: "unicornio", temporada: 1 });
    await inserir(db, "kids_filas", { crianca_id: id, itens: [{ id: ID(200), treino_id: T_ATIVO }] });
    await inserir(db, "kids_partidas_salvas", { crianca_id: id, estado: { versao: 1 } });
  }
  for (const [n, c] of [[1, ANA], [2, ANA], [3, BETO]]) await inserir(db, "kids_sessoes", sessao(n, c));
  await db.exec("delete from public.kids_exercicios"); // a semente do 006 (sem treinos antigos aqui, fica vazia)
  for (const [id, nome, aposentado] of [[AGACHA, "Agachamento", true], [PULO, "Pulo", true], [REMADA, "Remada", true]]) await inserir(db, "kids_exercicios", { id, nome, medida: "repeticoes", aposentado });
  await inserir(db, "kids_treinos", { id: T_ATIVO, nome: "Treino ativo", nevoa: 15, itens: [{ exercicio_id: AGACHA, nome: "Agachamento", medida: "repeticoes", quantidade: 10 }] });
  await inserir(db, "kids_treinos", { id: T_ANTIGO, nome: "Treino antigo", nevoa: 15, itens: [{ tipo: "Força", exercicio: " remada ", repeticoes: 8 }] });
  if (aplicar007) await db.exec(M007);
  return db;
}
const conta = async (db, tabela, coluna, id) => Number((await linhas(db, `select count(*)::int as n from public.${tabela} where ${coluna} = $1`, [id]))[0].n);
const falha = async (promessa, codigo) => { await assert.rejects(promessa, (e) => (codigo ? e.code === codigo : true)); };

test("007 roda duas vezes seguidas; fora das duas funções nenhum comando apaga; a criança antiga fica ativa", async () => {
  const db = await banco();
  await db.exec(M007);
  const semComentario = M007.replace(/--.*$/gm, "");
  const funcoes = semComentario.match(/\$\$[\s\S]*?\$\$/g) ?? [];
  // os do $$ ... $$ da política têm "create policy"; os de função têm os deletes
  const foraDasFuncoes = semComentario.replace(/create or replace function[\s\S]*?\$\$[\s\S]*?\$\$;/gi, "");
  const revokes = foraDasFuncoes.match(/\brevoke\b[^;]*;/gi) ?? [];
  for (const r of revokes) assert.match(r.replace(/\s+/g, " ").trim(), /^revoke all on function public\.kids_excluir_(exercicio|crianca)\(uuid\) from public, anon;$/i, `revoke fora do formato aceito: ${r}`);
  const sql = foraDasFuncoes.replace(/\brevoke\b[^;]*;/gi, "");
  for (const proibido of [/\bdrop\b/i, /\bdelete\b/i, /\btruncate\b/i, /\brename\b/i, /\bupdate\s+public\./i, /\bgrant\b[^;]*\bdelete\b/i, /\bto\s+anon\b/i, /\bto\s+public\b/i]) {
    assert.doesNotMatch(sql, proibido, String(proibido));
  }
  // os deletes que existem estão dentro das duas funções (4 da criança + 1 do exercício)
  const deletes = funcoes.join("\n").match(/\bdelete from public\.[a-z_]+/gi) ?? [];
  assert.deepEqual(deletes.map((d) => d.toLowerCase()), ["delete from public.kids_exercicios", "delete from public.kids_sessoes", "delete from public.kids_filas", "delete from public.kids_partidas_salvas", "delete from public.kids_praticantes"]);
  assert.deepEqual((await linhas(db, "select nome, arquivado from public.kids_praticantes order by nome")).map((c) => [c.nome, c.arquivado]), [["Ana", false], ["Beto", false]]);
  const politicas = await linhas(db, "select policyname, cmd from pg_policies where tablename = 'kids_praticantes' order by 1");
  assert.deepEqual(politicas.map((p) => `${p.policyname}:${p.cmd}`), ["kids_praticantes_arquiva:UPDATE", "kids_praticantes_cadastra:INSERT", "kids_praticantes_le:SELECT"], "uma política nova, sem duplicar na segunda vez");
  const fns = await linhas(db, "select proname, prosecdef, proconfig from pg_proc where proname like 'kids_excluir_%' order by 1");
  assert.deepEqual(fns.map((f) => [f.proname, f.prosecdef, f.proconfig]), [["kids_excluir_crianca", true, ["search_path=public"]], ["kids_excluir_exercicio", true, ["search_path=public"]]]);
  await db.close();
});

test("arquivar: a equipe muda só a coluna arquivado; quem não é da equipe e anon não mudam nada", async () => {
  const db = await banco();
  await equipe(db, () => db.query("update public.kids_praticantes set arquivado = true where id = $1", [ANA]));
  assert.equal((await linhas(db, "select arquivado from public.kids_praticantes where id = $1", [ANA]))[0].arquivado, true);
  await equipe(db, () => falha(db.query("update public.kids_praticantes set nome = 'X' where id = $1", [BETO]), "42501"));
  await estranho(db, () => db.query("update public.kids_praticantes set arquivado = true where id = $1", [BETO]));
  assert.equal((await linhas(db, "select arquivado from public.kids_praticantes where id = $1", [BETO]))[0].arquivado, false, "fora da equipe: a política não deixa (0 linhas)");
  await anonimo(db, () => falha(db.query("update public.kids_praticantes set arquivado = true where id = $1", [BETO]), "42501"));
  await equipe(db, () => db.query("update public.kids_praticantes set arquivado = false where id = $1", [ANA]));
  assert.equal((await linhas(db, "select arquivado from public.kids_praticantes where id = $1", [ANA]))[0].arquivado, false, "voltar a ativas");
  await db.close();
});

test("kids_excluir_crianca: só arquivada; só a equipe; apaga histórico, fila, partida e a criança; a outra fica", async () => {
  const db = await banco();
  const excluir = (id) => db.query("select public.kids_excluir_crianca($1)", [id]);
  await equipe(db, () => falha(excluir(ANA), "P0001"));
  assert.equal(await conta(db, "kids_praticantes", "id", ANA), 1, "não arquivada: nada sai");
  assert.equal(await conta(db, "kids_sessoes", "praticante_id", ANA), 2);
  await equipe(db, () => db.query("update public.kids_praticantes set arquivado = true where id = $1", [ANA]));
  await estranho(db, () => falha(excluir(ANA), "42501"));
  await anonimo(db, () => falha(excluir(ANA), "42501"));
  assert.equal(await conta(db, "kids_praticantes", "id", ANA), 1);
  await equipe(db, () => excluir(ANA));
  for (const [t, c] of [["kids_praticantes", "id"], ["kids_sessoes", "praticante_id"], ["kids_filas", "crianca_id"], ["kids_partidas_salvas", "crianca_id"]]) {
    assert.equal(await conta(db, t, c, ANA), 0, `${t} da Ana`);
    assert.equal(await conta(db, t, c, BETO), 1, `${t} do Beto fica`);
  }
  await db.close();
});

test("kids_excluir_exercicio: só aposentado e fora de treino ativo (pelo id e pelo nome antigo); só a equipe", async () => {
  const db = await banco();
  const excluir = (id) => db.query("select public.kids_excluir_exercicio($1)", [id]);
  await equipe(db, () => falha(excluir(AGACHA), "P0001")); // no Treino ativo pelo exercicio_id
  await equipe(db, () => falha(excluir(REMADA), "P0001")); // no Treino antigo pelo nome " remada "
  await equipe(db, () => db.query("update public.kids_exercicios set aposentado = false where id = $1", [PULO]));
  await equipe(db, () => falha(excluir(PULO), "P0001")); // não aposentado
  await equipe(db, () => db.query("update public.kids_exercicios set aposentado = true where id = $1", [PULO]));
  await estranho(db, () => falha(excluir(PULO), "42501"));
  await anonimo(db, () => falha(excluir(PULO), "42501"));
  assert.equal(await conta(db, "kids_exercicios", "id", PULO), 1);
  await equipe(db, () => excluir(PULO));
  assert.equal(await conta(db, "kids_exercicios", "id", PULO), 0);
  // o treino antigo arquivado: a Remada sai; o item do treino guarda o nome
  await equipe(db, () => db.query("update public.kids_treinos set arquivado = true where id = $1", [T_ANTIGO]));
  await equipe(db, () => excluir(REMADA));
  assert.equal(await conta(db, "kids_exercicios", "id", REMADA), 0);
  assert.deepEqual((await linhas(db, "select itens from public.kids_treinos where id = $1", [T_ANTIGO]))[0].itens, [{ tipo: "Força", exercicio: " remada ", repeticoes: 8 }]);
  await db.close();
});

test("a equipe continua SEM delete direto nas tabelas do Kids (só pelas funções)", async () => {
  const db = await banco();
  for (const t of ["kids_praticantes", "kids_sessoes", "kids_filas", "kids_partidas_salvas", "kids_exercicios", "kids_treinos"]) {
    await equipe(db, () => falha(db.query(`delete from public.${t}`), "42501"));
  }
  assert.equal(await conta(db, "kids_praticantes", "temporada", 1), 2);
  await db.close();
});

test("sem o 007 (o banco de hoje): a coluna e as funções não existem", async () => {
  const db = await banco({ aplicar007: false });
  await falha(db.query("select arquivado from public.kids_praticantes"), "42703");
  await falha(db.query("select public.kids_excluir_crianca($1)", [ANA]), "42883");
  await db.close();
});
