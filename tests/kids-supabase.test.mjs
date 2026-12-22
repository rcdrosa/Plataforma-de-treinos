// supabase/migrations/005_kids.sql (Jogo Kids) num Postgres em memória (PGlite), partindo do 001 como foi aplicado
// no Supabase real (tests/fixtures) + 002 + 003 + 004. Não acessa o Supabase real.
// Confere: roda duas vezes sem erro; o depósito "kids" é privado (20 MB, png/webp/jpeg/mp3) e só a equipe lê, envia
// e substitui (anon e quem não é da equipe, nada; ninguém apaga); a equipe cadastra a criança, grava o treino e a
// sessão exatamente como o app monta (registroDaSessao), e a sessão gravada duas vezes fica uma só; anon e quem
// não é da equipe não leem nem gravam; ninguém edita sessão nem apaga linha.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { registroDaSessao } from "../src/funcionalidades/kids/registro-sessao.mjs";
import { linhaSem006 } from "../src/funcionalidades/kids/repositorio-kids.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada } from "../src/funcionalidades/kids/sessao.mjs";

const ler = (caminho) => readFile(new URL(caminho, import.meta.url), "utf8");
const APLICADO = await ler("./fixtures/supabase-001-aplicado-2026-12-12.sql");
const ANTERIORES = [await ler("../supabase/migrations/002_terminologia.sql"), await ler("../supabase/migrations/003_aluno_por_id.sql"), await ler("../supabase/migrations/004_relatos_erro.sql")];
const M005 = await ler("../supabase/migrations/005_kids.sql");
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
create table storage.objects (id bigserial primary key, bucket_id text references storage.buckets(id), name text not null, tamanho bigint);
alter table storage.objects enable row level security;
-- como no Supabase: o papel authenticated/anon tem a tabela, quem decide é o RLS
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

async function banco() {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(APLICADO);
  for (const sql of ANTERIORES) await db.exec(sql);
  await db.query("select public.add_team_member('equipe@exemplo.com', 'Equipe')");
  await db.exec(M005);
  return db;
}

// as linhas exatamente como o app monta (repositorio-kids.mjs e registro-sessao.mjs)
const T0 = Date.UTC(2026, 11, 21, 14, 0, 0);
const treino = { id: "33333333-3333-4333-8333-333333333333", nome: "Treino de sábado", nevoa: 15, itens: [{ tipo: "Força", exercicio: "Agachamento", repeticoes: 10 }, { tipo: "Agilidade", exercicio: "Polichinelo", repeticoes: 20 }] };
const lia = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", nome: "Lia", personagem: "unicornio", temporada: 1 };
function sessaoTerminada() {
  let s = confirmarDado(criarSessao({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", praticante: lia, treino, semente: 7 }), T0);
  for (const [i, p] of s.missao.paradas.entries()) {
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada", T0 + (i + 1) * 60_000);
  }
  return concluirSessao(s, T0 + 20 * 60_000);
}
const valor = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);
function inserir(db, tabela, linha, sufixo = "") {
  const c = Object.keys(linha);
  return db.query(`insert into public.${tabela} (${c.join(", ")}) values (${c.map((_, i) => `$${i + 1}`).join(", ")}) ${sufixo}`, c.map((k) => valor(linha[k])));
}
// o que o supabase-js manda em upsert(..., { onConflict: "id", ignoreDuplicates: true }) e em upsert(..., { onConflict: "id" })
const inserirSeNovo = (db, tabela, linha) => inserir(db, tabela, linha, "on conflict (id) do nothing");
const gravarOuTrocar = (db, tabela, linha) => inserir(db, tabela, linha, `on conflict (id) do update set ${Object.keys(linha).filter((k) => k !== "id").map((k) => `${k} = excluded.${k}`).join(", ")}`);

test("005 roda duas vezes seguidas sem erro e não tem DROP", async () => {
  const db = await banco();
  await db.exec(M005);
  assert.doesNotMatch(M005.replace(/--.*$/gm, ""), /\bdrop\b/i, "o pedido é sem DROP");
  const politicas = await linhas(db, "select policyname from pg_policies where policyname like 'kids%' order by 1");
  assert.equal(politicas.length, 10, "3 do depósito + 7 das tabelas, sem duplicar na segunda vez");
  await db.close();
});

test("depósito kids: privado, 20 MB, png/webp/jpeg/mp3; um depósito antigo público volta a ser privado", async () => {
  const db = new PGlite();
  await db.exec(STUBS); await db.exec(APLICADO); for (const sql of ANTERIORES) await db.exec(sql);
  await db.exec("insert into storage.buckets (id, name, public) values ('kids', 'kids', true)");
  await db.exec(M005);
  const [b] = await linhas(db, "select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'kids'");
  assert.equal(b.public, false);
  assert.equal(Number(b.file_size_limit), 20 * 1024 * 1024);
  assert.deepEqual(b.allowed_mime_types, ["image/png", "image/webp", "image/jpeg", "audio/mpeg"]);
  await db.close();
});

test("arquivos do jogo: a equipe envia, lê e substitui; anon e quem não é da equipe nada; ninguém apaga; outro depósito não", async () => {
  const db = await banco();
  await equipe(db, () => db.query("insert into storage.objects (bucket_id, name, tamanho) values ('kids', 'v1/vila_ia.webp', 10)"));
  assert.equal((await equipe(db, () => linhas(db, "select name from storage.objects where bucket_id = 'kids'"))).length, 1);
  const trocadas = await equipe(db, () => db.query("update storage.objects set tamanho = 20 where bucket_id = 'kids' and name = 'v1/vila_ia.webp'"));
  assert.equal(trocadas.affectedRows, 1, "o envio com upsert substitui o arquivo");
  assert.equal((await anonimo(db, () => linhas(db, "select name from storage.objects where bucket_id = 'kids'"))).length, 0, "anon não vê");
  assert.equal((await estranho(db, () => linhas(db, "select name from storage.objects where bucket_id = 'kids'"))).length, 0, "fora da equipe não vê");
  await assert.rejects(() => anonimo(db, () => db.query("insert into storage.objects (bucket_id, name) values ('kids', 'v1/x.png')")));
  await assert.rejects(() => estranho(db, () => db.query("insert into storage.objects (bucket_id, name) values ('kids', 'v1/x.png')")));
  const apagadas = await equipe(db, () => db.query("delete from storage.objects where bucket_id = 'kids'"));
  assert.equal(apagadas.affectedRows, 0, "nem a equipe apaga pelo app");
  await db.exec("insert into storage.buckets (id, name, public) values ('outro', 'outro', false)");
  const outro = await equipe(db, () => db.query("insert into storage.objects (bucket_id, name) values ('outro', 'v1/x.png')").then(() => "gravou", () => "recusou"));
  assert.equal(outro, "recusou", "as políticas do 005 valem só para o depósito kids");
  await db.close();
});

test("tabelas: a equipe cadastra, grava o treino e a sessão como o app manda; a sessão gravada 2 vezes fica 1; o resumo soma", async () => {
  const db = await banco();
  const sessao = linhaSem006(registroDaSessao(sessaoTerminada())); // o banco só com o 005: o app grava sem as colunas do 006
  await equipe(db, async () => {
    await inserirSeNovo(db, "kids_praticantes", lia);
    await inserirSeNovo(db, "kids_praticantes", lia); // duplo clique no "Pronto!"
    await gravarOuTrocar(db, "kids_treinos", { id: treino.id, nome: treino.nome, itens: treino.itens, nevoa: treino.nevoa });
    await gravarOuTrocar(db, "kids_treinos", { id: treino.id, nome: "Treino de sábado 2", itens: treino.itens, nevoa: 20 }); // o Ricardo edita
    await inserirSeNovo(db, "kids_sessoes", sessao);
    await inserirSeNovo(db, "kids_sessoes", sessao); // a mesma sessão de novo (duplo clique / nova tentativa)
  });
  assert.equal((await equipe(db, () => linhas(db, "select id from public.kids_praticantes"))).length, 1);
  const [t] = await equipe(db, () => linhas(db, "select nome, nevoa from public.kids_treinos"));
  assert.deepEqual(t, { nome: "Treino de sábado 2", nevoa: 20 });
  const sessoes = await equipe(db, () => linhas(db, "select praticante_id, tempo_total_s, baus_abertos, monstros_total, figurinha, missao from public.kids_sessoes where praticante_id = $1", [lia.id]));
  assert.equal(sessoes.length, 1, "uma sessão só");
  assert.equal(sessoes[0].tempo_total_s, 20 * 60);
  assert.equal(sessoes[0].figurinha, true);
  assert.equal(sessoes[0].missao.treino.nome, "Treino de sábado", "a cópia do treino usado fica na sessão");
  await db.close();
});

test("tabelas: anon e quem não é da equipe não leem nem gravam; ninguém edita sessão nem apaga linha", async () => {
  const db = await banco();
  const sessao = linhaSem006(registroDaSessao(sessaoTerminada())); // o banco só com o 005: o app grava sem as colunas do 006
  await equipe(db, async () => { await inserirSeNovo(db, "kids_praticantes", lia); await inserirSeNovo(db, "kids_sessoes", sessao); });
  for (const [quem, fn] of [["anon", anonimo], ["fora da equipe", estranho]]) {
    const lidas = await fn(db, () => linhas(db, "select id from public.kids_sessoes").then((r) => r.length, () => 0));
    assert.equal(lidas, 0, `${quem} não lê sessões`);
    const lidasP = await fn(db, () => linhas(db, "select id from public.kids_praticantes").then((r) => r.length, () => 0));
    assert.equal(lidasP, 0, `${quem} não lê crianças`);
    await assert.rejects(() => fn(db, () => inserir(db, "kids_praticantes", { id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", nome: "Intruso", personagem: "unicornio" })), `${quem} não cadastra`);
  }
  await assert.rejects(() => equipe(db, () => db.query("update public.kids_sessoes set baus_abertos = 99")), "sessão não se edita");
  await assert.rejects(() => equipe(db, () => db.query("delete from public.kids_sessoes")), "sessão não se apaga");
  await assert.rejects(() => equipe(db, () => db.query("delete from public.kids_praticantes")), "criança não se apaga pelo app");
  await assert.rejects(() => equipe(db, () => inserir(db, "kids_praticantes", { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", nome: "", personagem: "unicornio" })), "nome vazio recusado");
  await db.close();
});
