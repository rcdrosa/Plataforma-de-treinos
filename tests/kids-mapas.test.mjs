// Planeta Terrinha, «mapas por treino» (M-20261225-02, item 1): o professor escolhe em quais mapas (1 a 4) o treino
// acontece e as paradas só vão para eles. Regras puras e o repositório (Supabase FALSO e modo local), sem rede:
//   - a leitura única do campo `biomas` (ausente, vazio ou inválido = os 4) e a capacidade 6·m − 1;
//   - a conferência do editor (desmarcar um mapa, novo bloco, Salvar) e a do repositório;
//   - o sorteio com 1, 2, 3 e 4 mapas (só nos escolhidos, sem repetir lugar, rodízio equilibrado, erro claro);
//   - o ajuste no começo do jogo vale só para a sessão; a partida salva de antes abre com os 4 mapas;
//   - a saída da Vila para um mapa fechado não troca de cena e avisa uma vez; o minimapa marca o cadeado.
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { BIOMAS, LUGARES_PARADA, MAX_BLOCOS, SAIDAS } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { alternarBioma, biomasLidos, capacidadeDoTreino, erroDosBiomas, limiteDeBlocos, textoDaCapacidade, textoDosMapas } from "../src/funcionalidades/kids/biomas-treino.mjs";
import { criarAleatorio, criarMissao, dividirMissao, sortearParadas } from "../src/funcionalidades/kids/missao.mjs";
import { biomasAbertos, criarSessao, sessaoDoJson, sessaoParaJson } from "../src/funcionalidades/kids/sessao.mjs";
import { partidaDoJson, partidaParaJson } from "../src/funcionalidades/kids/partida-salva.mjs";
import { conferirTravessia } from "../src/funcionalidades/kids/movimento.mjs";
import { estadoNoMinimapa } from "../src/funcionalidades/kids/motor/minimapa.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const A = { exercicio_id: ID(11), nome: "Agachamento", medida: "repeticoes", quantidade: 10 };
const bloco = (exercicios = [A], series = 1) => ({ tipo: "bloco", series, modo: "voltas", exercicios });
const blocos = (n) => Array.from({ length: n }, () => bloco());
const treinoDe = (n, biomas) => ({ id: ID(21), nome: "Treino", nevoa: 15, itens: blocos(n), ...(biomas === undefined ? {} : { biomas }) });
const ANA = { id: ID(1), nome: "Ana", personagem: "unicornio" };

test("leitura única: ausente, vazio, não-lista ou com mapa desconhecido = os 4; repetido sai; ordem a de BIOMAS", () => {
  assert.deepEqual(BIOMAS, ["gelo", "floresta", "deserto", "pantano"]);
  for (const v of [undefined, null, [], "gelo", 3, {}, ["gelo", "lua"], [null], [1]]) assert.deepEqual(biomasLidos(v), BIOMAS, JSON.stringify(v));
  assert.deepEqual(biomasLidos(["pantano", "gelo"]), ["gelo", "pantano"]);
  assert.deepEqual(biomasLidos(["deserto", "deserto"]), ["deserto"]);
  // devolve uma lista nova (quem mexer nela não muda a config)
  const l = biomasLidos(undefined); l.push("x"); assert.deepEqual(BIOMAS, ["gelo", "floresta", "deserto", "pantano"]);
});

test("capacidade = 6·m − 1, calculada dos LUGARES_PARADA (não fixa); o editor para no menor entre ela e MAX_BLOCOS", () => {
  const lugares = (bs) => bs.reduce((s, b) => s + LUGARES_PARADA[b].length, 0);
  assert.equal(capacidadeDoTreino(["gelo"]), lugares(["gelo"]) - 1);
  assert.equal(capacidadeDoTreino(["gelo"]), 5);
  assert.equal(capacidadeDoTreino(["gelo", "deserto"]), 11);
  assert.equal(capacidadeDoTreino(["gelo", "deserto", "pantano"]), 17);
  assert.equal(capacidadeDoTreino(undefined), 23);
  assert.equal(limiteDeBlocos(["gelo"]), 5);
  assert.equal(limiteDeBlocos(BIOMAS), Math.min(23, MAX_BLOCOS));
  assert.equal(textoDaCapacidade(["gelo"]), "Com 1 mapa cabem até 5 blocos.");
  assert.equal(textoDaCapacidade(["gelo", "floresta"]), "Com 2 mapas, até 11 blocos.");
  assert.equal(textoDosMapas(["gelo"]), "1 mapa");
  assert.equal(textoDosMapas(["gelo", "floresta"]), "2 mapas");
  assert.equal(textoDosMapas(undefined), "4 mapas");
});

test("editor: pelo menos 1 mapa; não desmarca se os blocos não cabem (diz quantos cabem); marcar sempre pode", () => {
  // desmarcar o último: recusa
  assert.deepEqual(alternarBioma(["gelo"], "gelo", 1), { biomas: ["gelo"], aviso: "Deixe pelo menos 1 mapa marcado." });
  // 6 blocos em 2 mapas: tirar 1 deixaria 1 mapa (cabem 5): recusa com a capacidade
  assert.deepEqual(alternarBioma(["gelo", "floresta"], "floresta", 6), { biomas: ["gelo", "floresta"], aviso: "Com 1 mapa cabem até 5 blocos." });
  // 5 blocos: pode
  assert.deepEqual(alternarBioma(["gelo", "floresta"], "floresta", 5), { biomas: ["gelo"], aviso: null });
  // marcar: na ordem de BIOMAS
  assert.deepEqual(alternarBioma(["pantano"], "gelo", 3), { biomas: ["gelo", "pantano"], aviso: null });
  // mapa desconhecido: nada muda
  assert.deepEqual(alternarBioma(["gelo"], "lua", 1), { biomas: ["gelo"], aviso: null });
  // a conferência do Salvar (a mesma mensagem)
  assert.equal(erroDosBiomas(["gelo"], 5), null);
  assert.equal(erroDosBiomas(["gelo"], 6), "Com 1 mapa cabem até 5 blocos.");
  assert.equal(erroDosBiomas(["gelo", "deserto"], 12), "Com 2 mapas, até 11 blocos.");
  assert.equal(erroDosBiomas([], 1), "Deixe pelo menos 1 mapa marcado.");
  assert.equal(erroDosBiomas(undefined, 20), null, "sem o campo = os 4 mapas");
});

/** Diferença entre o bioma com mais e o com menos paradas (só entre os escolhidos). */
const desequilibrio = (paradas, biomas) => { const c = biomas.map((b) => paradas.filter((p) => p.bioma === b).length); return Math.max(...c) - Math.min(...c); };

for (const escolhidos of [["floresta"], ["gelo", "pantano"], ["gelo", "floresta", "deserto"], BIOMAS]) {
  test(`sorteio com ${escolhidos.length} mapa(s) (${escolhidos.join(", ")}): só neles, sem repetir lugar, rodízio equilibrado`, () => {
    const cap = capacidadeDoTreino(escolhidos);
    for (const n of [1, 2, Math.min(cap, MAX_BLOCOS)]) {
      for (let semente = 1; semente <= 40; semente += 1) {
        const m = criarMissao(treinoDe(n, escolhidos), semente);
        assert.equal(m.paradas.length, n + 1, "N blocos + 1 figurinha");
        assert.ok(m.paradas.every((p) => escolhidos.includes(p.bioma)), `semente ${semente}: parada fora dos mapas: ${m.paradas.map((p) => p.bioma)}`);
        assert.equal(new Set(m.paradas.map((p) => p.id)).size, m.paradas.length, "lugar repetido");
        assert.ok(desequilibrio(m.paradas, escolhidos) <= 1, `semente ${semente}: ${escolhidos.map((b) => m.paradas.filter((p) => p.bioma === b).length)}`);
      }
    }
  });
}

test("capacidade estourada: erro claro (criarMissao e sortearParadas); sem `biomas` = o de hoje (os 4)", () => {
  assert.throws(() => criarMissao(treinoDe(6, ["gelo"]), 1), /Com 1 mapa cabem até 5 blocos\. Este treino tem 6\./);
  assert.throws(() => sortearParadas(dividirMissao(6), criarAleatorio(1), LUGARES_PARADA, ["gelo"]), /lugares insuficientes/);
  const semCampo = criarMissao(treinoDe(7), 9);
  const comOs4 = criarMissao(treinoDe(7, [...BIOMAS]), 9);
  assert.deepEqual(semCampo.paradas, comOs4.paradas, "sem o campo, o mesmo sorteio dos 4 mapas");
  assert.ok(new Set(semCampo.paradas.map((p) => p.bioma)).size >= 4);
});

test("sessão: o ajuste do começo do jogo vale só para ela (o treino de origem não muda); a cópia guarda os mapas lidos", () => {
  const treino = treinoDe(3, ["gelo", "floresta", "deserto", "pantano"]);
  const doJogo = { ...treino, biomas: ["deserto", "gelo"] }; // a JanelaQuemJoga troca só na cópia que vai para o jogo
  const s = criarSessao({ id: ID(300), praticante: ANA, treino: doJogo, semente: 4 });
  assert.deepEqual(s.treino.biomas, ["gelo", "deserto"]);
  assert.deepEqual(biomasAbertos(s), ["gelo", "deserto"]);
  assert.ok(s.missao.paradas.every((p) => ["gelo", "deserto"].includes(p.bioma)));
  assert.deepEqual(treino.biomas, ["gelo", "floresta", "deserto", "pantano"], "o treino salvo continua com os 4");
  // ida e volta pela partida salva
  const volta = partidaDoJson(JSON.parse(JSON.stringify(partidaParaJson({ ...s, fase: "jogo", ativoDesde: null }, 0))));
  assert.deepEqual(volta.treino.biomas, ["gelo", "deserto"]);
});

test("partida salva de ANTES deste lote (treino sem `biomas`, baú sem retrato): abre com os 4 mapas e o mesmo sorteio", () => {
  const s = criarSessao({ id: ID(301), praticante: ANA, treino: treinoDe(4), semente: 12 });
  const antiga = JSON.parse(JSON.stringify(sessaoParaJson({ ...s, fase: "jogo" })));
  delete antiga.treino.biomas;
  delete antiga.missao.posicaoBaus;
  for (const p of antiga.missao.paradas) delete p.bau;
  const lida = sessaoDoJson(antiga);
  assert.deepEqual(biomasAbertos(lida), BIOMAS);
  assert.deepEqual(lida.missao.paradas.map((p) => p.id), s.missao.paradas.map((p) => p.id), "as mesmas paradas");
});

test("Vila: a saída para um mapa FECHADO não atravessa e avisa uma vez; só avisa de novo depois de se afastar", () => {
  const saidas = SAIDAS.vila;
  const norte = saidas.find((e) => e.s === "N"); // vai para o Gelo
  const abertos = ["floresta", "deserto"];
  // chegou na borda norte (gelo fechado)
  let r = conferirTravessia({ armado: true, saidas, x: norte.c, y: 26, abertos });
  assert.equal(r.saida, null, "não troca de cena");
  assert.equal(r.fechada?.to, "gelo");
  assert.equal(r.armado, false);
  // parado perto da borda: não avisa de novo
  r = conferirTravessia({ armado: r.armado, saidas, x: norte.c, y: 30, abertos });
  assert.equal(r.fechada, null); assert.equal(r.saida, null); assert.equal(r.armado, false);
  // afastou mais de 50 px: rearma, e voltando à borda avisa de novo
  r = conferirTravessia({ armado: r.armado, saidas, x: norte.c, y: 120, abertos });
  assert.equal(r.armado, true);
  r = conferirTravessia({ armado: r.armado, saidas, x: norte.c, y: 26, abertos });
  assert.equal(r.fechada?.to, "gelo");
  // a saída para um mapa aberto atravessa como antes
  const leste = saidas.find((e) => e.to === "floresta");
  r = conferirTravessia({ armado: true, saidas, x: 1672 - 10, y: leste.c, abertos });
  assert.equal(r.saida?.to, "floresta"); assert.equal(r.fechada ?? null, null);
  // sem `abertos` (antes deste lote): tudo aberto
  r = conferirTravessia({ armado: true, saidas, x: norte.c, y: 26 });
  assert.equal(r.saida?.to, "gelo");
  // a volta para a Vila nunca fecha
  r = conferirTravessia({ armado: true, saidas: SAIDAS.gelo, x: 826, y: 941 - 7, abertos: ["floresta"] });
  assert.equal(r.saida?.to, "vila");
});

test("minimapa: mapa fechado = cadeado (mesmo revelado no modo teste); a Vila nunca fecha; o resto como antes", () => {
  const abertos = ["gelo", "pantano"];
  const visitadas = { vila: true, gelo: true, floresta: true };
  assert.equal(estadoNoMinimapa("floresta", visitadas, abertos), "fechado");
  assert.equal(estadoNoMinimapa("deserto", visitadas, abertos), "fechado");
  assert.equal(estadoNoMinimapa("gelo", visitadas, abertos), "visitado");
  assert.equal(estadoNoMinimapa("pantano", visitadas, abertos), "escondido");
  assert.equal(estadoNoMinimapa("vila", visitadas, abertos), "visitado");
  assert.equal(estadoNoMinimapa("deserto", visitadas), "escondido", "sem `abertos`: como antes");
});

const adaptadores = [
  ["Supabase falso com o 009", () => { const f = fakeSupabaseKids({ com009: true }); return { f, repo: criarRepositorioKids(remotoKidsSupabase(f.supabase)) }; }],
  ["local (appStorage)", () => ({ f: null, repo: criarRepositorioKids(remotoKidsLocal(memoryStorage())) })],
];
for (const [nome, criar] of adaptadores) {
  test(`${nome}: salvar e ler o treino com os mapas (ida e volta); recusa o que não cabe; sem o campo = os 4`, async () => {
    const { f, repo } = criar();
    await repo.criarExercicio({ id: A.exercicio_id, nome: A.nome, medida: A.medida });
    assert.equal(await repo.estado009(), true);
    const salvo = await repo.salvarTreino({ ...treinoDe(3), biomas: ["pantano", "gelo"], arquivado: false });
    assert.deepEqual(salvo.biomas, ["gelo", "pantano"]);
    const lido = (await repo.listarTreinos()).find((t) => t.id === ID(21));
    assert.deepEqual(lido.biomas, ["gelo", "pantano"]);
    if (f) assert.deepEqual(f.state.tabelas.kids_treinos.get(ID(21)).biomas, ["gelo", "pantano"]);
    await assert.rejects(repo.salvarTreino({ ...treinoDe(6), biomas: ["gelo"] }), (e) => e.tipo === "invalido" && e.message === "Com 1 mapa cabem até 5 blocos.");
    await assert.rejects(repo.salvarTreino({ ...treinoDe(1), biomas: [] }), (e) => e.tipo === "invalido" && e.message === "Deixe pelo menos 1 mapa marcado.");
    // treino gravado antes deste lote (sem o campo): lê os 4
    if (f) f.state.tabelas.kids_treinos.set(ID(22), { id: ID(22), nome: "Antigo", nevoa: 15, itens: blocos(2), arquivado: false });
    else await repo.salvarTreino({ ...treinoDe(2), id: ID(22), nome: "Antigo" });
    assert.deepEqual((await repo.listarTreinos()).find((t) => t.id === ID(22)).biomas, BIOMAS);
  });
}

test("Supabase falso SEM o 009 (o banco de hoje): o app funciona com os 4 mapas e não manda a coluna nova", async () => {
  const f = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(f.supabase));
  await repo.criarExercicio({ id: A.exercicio_id, nome: A.nome, medida: A.medida });
  assert.equal(await repo.estado009(), false);
  const salvo = await repo.salvarTreino({ ...treinoDe(3), biomas: ["gelo"], arquivado: false });
  assert.deepEqual(salvo.biomas, BIOMAS);
  assert.equal(Object.prototype.hasOwnProperty.call(f.state.tabelas.kids_treinos.get(ID(21)), "biomas"), false, "a coluna não existe: não vai na gravação");
  assert.deepEqual((await repo.listarTreinos())[0].biomas, BIOMAS);
});
