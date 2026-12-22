// supabase/migrations/006_kids_admin.sql (Planeta Terrinha) num Postgres em memória (PGlite), partindo do 001 como foi
// aplicado (tests/fixtures) + 002 + 003 + 004 + 005. Não acessa o Supabase real. Confere: roda duas vezes; só comandos
// não destrutivos; a equipe lê e grava em cada tabela nova; anon e quem não é da equipe não leem nem gravam; ninguém
// apaga; a sessão abandonada grava como o app manda (registroDoAbandono); a versão da fila recusa a gravação velha; a
// semente da biblioteca não duplica; as linhas antigas ganham os padrões certos.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { registroDaSessao, registroDoAbandono } from "../src/funcionalidades/kids/registro-sessao.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const APLICADO = await ler("./fixtures/supabase-001-aplicado-2026-12-12.sql");
const ANTERIORES = await Promise.all(["002_terminologia", "003_aluno_por_id", "004_relatos_erro", "005_kids"].map((n) => ler(`../supabase/migrations/${n}.sql`)));
const M006 = await ler("../supabase/migrations/006_kids_admin.sql");
const MEMBRO = "11111111-1111-4111-8111-111111111111";
const ESTRANHO = "22222222-2222-4222-8222-222222222222";

// os mesmos stubs do teste do 005 (tests/kids-supabase.test.mjs): papéis, auth.uid() e o privilégio padrão do Supabase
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
function inserir(db, tabela, linha, sufixo = "") {
  const c = Object.keys(linha);
  return db.query(`insert into public.${tabela} (${c.join(", ")}) values (${c.map((_, i) => `$${i + 1}`).join(", ")}) ${sufixo}`, c.map((k) => valor(linha[k])));
}

const lia = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Lia", personagem: "unicornio", temporada: 1 };
const treinoAntigo = { id: "33333333-3333-4333-8333-333333333333", nome: "Treino de sábado", nevoa: 15, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 10 }, { tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 20 }] };
const treinoAntigo2 = { id: "44444444-4444-4444-8444-444444444444", nome: "Treino de domingo", nevoa: 15, itens: [{ tipo: "Força", exercicio: " agachamento ", repeticoes: 8 }, { tipo: "Força", exercicio: "Remada", repeticoes: 8 }, "lixo"] };
const T0 = Date.UTC(2026, 11, 22, 9, 0, 0);

/** Banco como está no Supabase real hoje (001…005 aplicados), com dado antigo, e depois o 006. */
async function banco({ aplicar006 = true } = {}) {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  for (const sql of ANTERIORES) await db.exec(sql);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  // dado de antes do 006: criança, 2 treinos no formato antigo e uma sessão concluída (sem as colunas novas)
  await inserir(db, "kids_praticantes", lia);
  await inserir(db, "kids_treinos", treinoAntigo);
  await inserir(db, "kids_treinos", treinoAntigo2);
  const antiga = registroDaSessao(sessaoJogada("cccccccc-cccc-4ccc-8ccc-cccccccccccc", true));
  delete antiga.resultado; delete antiga.fila_item_id;
  await inserir(db, "kids_sessoes", antiga);
  if (aplicar006) await db.exec(M006);
  return db;
}

function sessaoJogada(id, concluir, filaItemId = null) {
  let s = { ...confirmarDado(criarSessao({ id, praticante: lia, treino: treinoAntigo, semente: 7 }), T0), filaItemId };
  for (const [i, p] of s.missao.paradas.entries()) {
    if (!concluir && i >= 1) break;
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada", T0 + (i + 1) * 60_000);
  }
  return concluir ? concluirSessao(s, T0 + 20 * 60_000) : s;
}

test("006 roda duas vezes seguidas sem erro e só tem comando não destrutivo", async () => {
  const db = await banco();
  await db.exec(M006);
  const semComentario = M006.replace(/--.*$/gm, "");
  // revoke (passo 19) é o único comando a mais aceito: só TIRA permissão, numa lista de tabelas kids_*, de papéis.
  // Ele sai do texto antes da busca abaixo (as palavras "delete" e "truncate" dele são privilégios, não comandos).
  const revokes = semComentario.match(/\brevoke\b[^;]*;/gi) ?? [];
  for (const r of revokes) {
    assert.match(r.replace(/\s+/g, " ").trim(), /^revoke [a-z, ]+ on (public\.kids_[a-z_]+)(, public\.kids_[a-z_]+)* from (public|anon|authenticated)(, (public|anon|authenticated))*;$/i, `revoke fora do formato aceito: ${r}`);
  }
  const sql = semComentario.replace(/\brevoke\b[^;]*;/gi, "");
  for (const proibido of [/\bdrop\b/i, /\bdelete\b/i, /\btruncate\b/i, /\brename\b/i, /\bupdate\s+public\./i, /\bdrop\s+column\b/i, /\bgrant\b[^;]*\bdelete\b/i, /\bto\s+anon\b/i, /\bto\s+public\b/i]) {
    assert.doesNotMatch(sql, proibido, String(proibido));
  }
  const politicas = await linhas(db, "select tablename, cmd from pg_policies where tablename in ('kids_exercicios','kids_filas','kids_partidas_salvas') order by 1, 2");
  assert.deepEqual(politicas.map((p) => `${p.tablename}:${p.cmd}`), [
    "kids_exercicios:INSERT", "kids_exercicios:SELECT", "kids_exercicios:UPDATE",
    "kids_filas:INSERT", "kids_filas:SELECT", "kids_filas:UPDATE",
    "kids_partidas_salvas:INSERT", "kids_partidas_salvas:SELECT", "kids_partidas_salvas:UPDATE",
  ], "3 políticas por tabela, sem duplicar na segunda vez, nenhuma de DELETE");
  for (const t of ["kids_exercicios", "kids_filas", "kids_partidas_salvas"]) {
    const [r] = await linhas(db, "select relrowsecurity from pg_class where relname = $1", [t]);
    assert.equal(r.relrowsecurity, true, `RLS ligada em ${t}`);
  }
  await db.close();
});

test("linhas antigas: sessão vira 'concluida' com fila_item_id null; treino fica não arquivado; nada se perde", async () => {
  const db = await banco();
  const [s] = await linhas(db, "select resultado, fila_item_id, baus_abertos from public.kids_sessoes");
  assert.equal(s.resultado, "concluida");
  assert.equal(s.fila_item_id, null);
  assert.deepEqual((await linhas(db, "select nome, arquivado from public.kids_treinos order by nome")).map((t) => [t.nome, t.arquivado]), [["Treino de domingo", false], ["Treino de sábado", false]]);
  const [t] = await linhas(db, "select itens from public.kids_treinos where id = $1", [treinoAntigo.id]);
  assert.deepEqual(t.itens, treinoAntigo.itens, "os itens antigos não foram reescritos");
  await db.close();
});

test("semente: os nomes dos treinos antigos viram exercícios (sem repetir maiúscula/espaço); rodar de novo não duplica nem atropela o que existe", async () => {
  const db = await banco();
  const nomes = async () => (await linhas(db, "select nome, medida from public.kids_exercicios order by lower(nome)")).map((e) => `${e.nome}/${e.medida}`);
  assert.deepEqual(await nomes(), ["Agachamento/repeticoes", "Polichinelo/repeticoes", "Remada/repeticoes"]);
  await db.exec(M006);
  await db.exec(M006);
  assert.deepEqual(await nomes(), ["Agachamento/repeticoes", "Polichinelo/repeticoes", "Remada/repeticoes"]);
  await equipe(db, () => db.query("update public.kids_exercicios set medida = 'segundos' where nome = 'Remada'"));
  await db.exec(M006);
  assert.deepEqual(await nomes(), ["Agachamento/repeticoes", "Polichinelo/repeticoes", "Remada/segundos"], "a semente não mexe no que já existe");
  await db.close();
});

test("a equipe lê e grava em cada tabela nova, como o app manda; nome repetido recusado; medida errada recusada", async () => {
  const db = await banco();
  await equipe(db, async () => {
    await inserir(db, "kids_exercicios", { id: "55555555-5555-4555-8555-555555555555", nome: "Prancha", medida: "segundos" });
    await assert.rejects(() => inserir(db, "kids_exercicios", { id: "66666666-6666-4666-8666-666666666666", nome: "  PRANCHA ", medida: "segundos" }), /duplicate|unique/i);
    await assert.rejects(() => inserir(db, "kids_exercicios", { id: "77777777-7777-4777-8777-777777777777", nome: "Corrida", medida: "metros" }), /check/i);
    const aposentou = await db.query("update public.kids_exercicios set aposentado = true where id = '55555555-5555-4555-8555-555555555555'");
    assert.equal(aposentou.affectedRows, 1);
    const arquivou = await db.query("update public.kids_treinos set arquivado = true where id = $1", [treinoAntigo2.id]);
    assert.equal(arquivou.affectedRows, 1);
    await inserir(db, "kids_filas", { crianca_id: lia.id, itens: [{ id: "88888888-8888-4888-8888-888888888888", treino_id: treinoAntigo.id }] });
    await inserir(db, "kids_partidas_salvas", { crianca_id: lia.id, estado: { versao: 1 }, fila_item_id: "88888888-8888-4888-8888-888888888888", versao: 1 });
    const descartou = await db.query("update public.kids_partidas_salvas set estado = null where crianca_id = $1", [lia.id]);
    assert.equal(descartou.affectedRows, 1, "descartar = estado null");
  });
  const [f] = await equipe(db, () => linhas(db, "select versao, itens from public.kids_filas"));
  assert.equal(f.versao, 1);
  assert.equal(f.itens.length, 1);
  const [p] = await equipe(db, () => linhas(db, "select estado from public.kids_partidas_salvas"));
  assert.equal(p.estado, null);
  assert.equal((await equipe(db, () => linhas(db, "select id from public.kids_exercicios"))).length, 4);
  await assert.rejects(() => equipe(db, () => inserir(db, "kids_filas", { crianca_id: "99999999-9999-4999-8999-999999999999", itens: [] })), /foreign key/i, "fila só de criança cadastrada");
  await db.close();
});

test("a versão da fila recusa a gravação velha (update ... where versao = a lida)", async () => {
  const db = await banco();
  await equipe(db, () => inserir(db, "kids_filas", { crianca_id: lia.id, itens: [] }));
  const gravar = (lida, itens) => equipe(db, () => db.query("update public.kids_filas set itens = $1, versao = versao + 1, atualizado_em = now() where crianca_id = $2 and versao = $3", [JSON.stringify(itens), lia.id, lida]));
  assert.equal((await gravar(1, [{ id: "a", treino_id: "t" }])).affectedRows, 1, "o aparelho A grava");
  assert.equal((await gravar(1, [])).affectedRows, 0, "o aparelho B, que leu a versão 1, é recusado");
  const [f] = await equipe(db, () => linhas(db, "select versao, itens from public.kids_filas"));
  assert.equal(f.versao, 2);
  assert.equal(f.itens.length, 1, "a gravação velha não apagou a fila");
  await db.close();
});

test("sessão abandonada grava como o app manda; a concluída leva o item da fila; resultado fora da lista recusado; sessão não se edita", async () => {
  const db = await banco();
  const item = "88888888-8888-4888-8888-888888888888";
  const abandono = registroDoAbandono(sessaoJogada("dddddddd-dddd-4ddd-8ddd-dddddddddddd", false, item), T0 + 5 * 60_000);
  const concluida = registroDaSessao(sessaoJogada("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", true, item));
  await equipe(db, async () => {
    await inserir(db, "kids_sessoes", abandono, "on conflict (id) do nothing");
    await inserir(db, "kids_sessoes", abandono, "on conflict (id) do nothing");
    await inserir(db, "kids_sessoes", concluida, "on conflict (id) do nothing");
  });
  const r = await equipe(db, () => linhas(db, "select id, resultado, fila_item_id from public.kids_sessoes where fila_item_id = $1 order by resultado", [item]));
  assert.deepEqual(r.map((l) => [l.id, l.resultado]), [[abandono.id, "abandonada"], [concluida.id, "concluida"]]);
  await assert.rejects(() => equipe(db, () => inserir(db, "kids_sessoes", { ...concluida, id: "ffffffff-ffff-4fff-8fff-ffffffffffff", resultado: "pausada" })), /check/i);
  await assert.rejects(() => equipe(db, () => db.query("update public.kids_sessoes set resultado = 'concluida'")), "sessão não se edita (abandono não vira concluído)");
  await db.close();
});

test("permissões (passo 19), com o 006 rodado duas vezes: anon sem NENHUM privilégio nas 6 tabelas kids_*; a equipe logada sem delete, truncate, references nem trigger", async () => {
  // o banco de teste dá tudo a anon e authenticated em tabela nova (privilégio padrão, como num Supabase criado do zero)
  const db = await banco();
  await db.exec(M006);
  const TABELAS = ["kids_praticantes", "kids_treinos", "kids_sessoes", "kids_exercicios", "kids_filas", "kids_partidas_salvas"];
  const PRIVILEGIOS = ["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"];
  const tem = async (papel, tabela, privilegio) => (await linhas(db, "select has_table_privilege($1, $2, $3) as ok", [papel, `public.${tabela}`, privilegio]))[0].ok;
  for (const tabela of TABELAS) {
    for (const privilegio of PRIVILEGIOS) assert.equal(await tem("anon", tabela, privilegio), false, `anon sem ${privilegio} em ${tabela}`);
    for (const privilegio of ["DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"]) assert.equal(await tem("authenticated", tabela, privilegio), false, `equipe logada sem ${privilegio} em ${tabela}`);
    assert.equal(await tem("authenticated", tabela, "SELECT"), true, `a equipe logada continua lendo ${tabela}`);
  }
  for (const tabela of ["kids_exercicios", "kids_filas", "kids_partidas_salvas"]) {
    for (const privilegio of ["INSERT", "UPDATE"]) assert.equal(await tem("authenticated", tabela, privilegio), true, `a equipe logada continua com ${privilegio} em ${tabela}`);
  }
  await db.close();
});

test("anon e quem não é da equipe não leem nem gravam nas tabelas novas; ninguém apaga linha", async () => {
  const db = await banco();
  await equipe(db, async () => {
    await inserir(db, "kids_filas", { crianca_id: lia.id, itens: [] });
    await inserir(db, "kids_partidas_salvas", { crianca_id: lia.id, estado: { versao: 1 }, versao: 1 });
  });
  const tabelas = { kids_exercicios: { id: "55555555-5555-4555-8555-555555555555", nome: "Intruso", medida: "segundos" }, kids_filas: { crianca_id: lia.id, itens: [] }, kids_partidas_salvas: { crianca_id: lia.id, estado: null, versao: 1 } };
  for (const [quem, fn] of [["anon", anonimo], ["fora da equipe", estranho]]) {
    for (const [tabela, linha] of Object.entries(tabelas)) {
      const lidas = await fn(db, () => linhas(db, `select * from public.${tabela}`).then((x) => x.length, () => 0));
      assert.equal(lidas, 0, `${quem} não lê ${tabela}`);
      await assert.rejects(() => fn(db, () => inserir(db, tabela, linha)), `${quem} não grava em ${tabela}`);
      const editadas = await fn(db, () => db.query(`update public.${tabela} set versao = 99`.replace("set versao = 99", tabela === "kids_exercicios" ? "set aposentado = true" : "set versao = 99")).then((x) => x.affectedRows, () => 0));
      assert.equal(editadas, 0, `${quem} não edita ${tabela}`);
    }
  }
  for (const tabela of [...Object.keys(tabelas), "kids_treinos", "kids_sessoes", "kids_praticantes"]) {
    const apagadas = await equipe(db, () => db.query(`delete from public.${tabela}`).then((x) => x.affectedRows, () => 0));
    assert.equal(apagadas, 0, `ninguém apaga em ${tabela} (nem a equipe)`);
  }
  assert.equal((await equipe(db, () => linhas(db, "select * from public.kids_filas"))).length, 1);
  await db.close();
});

test("sem o 006 aplicado (como o site no ar hoje): as tabelas novas não existem e a sessão com as colunas novas é recusada", async () => {
  const db = await banco({ aplicar006: false });
  await assert.rejects(() => equipe(db, () => linhas(db, "select * from public.kids_filas")), (e) => e.code === "42P01");
  const nova = registroDaSessao(sessaoJogada("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", true));
  await assert.rejects(() => equipe(db, () => inserir(db, "kids_sessoes", nova)), (e) => e.code === "42703", "é por isso que o app tira resultado e fila_item_id sem o 006");
  await db.close();
});
