// Planeta Terrinha, «lugares dos baús em lista privada» (M-20261225-02, item 3). Só dados INVENTADOS (a lista de
// demonstração e as linhas de mentira daqui); nenhuma senha, charada ou lugar real entra no repositório.
//   - a leitura da planilha colada (tabulação, «;», «,», aspas, cabeçalho) e os erros por linha em português;
//   - o embaralhamento único (com o gerador criptográfico) e a ordem 1..M;
//   - o k-ésimo baú recebe lugares[(posicao + k) mod n], com o retrato; a posição volta ao começo depois do fim;
//   - na mesma rodada, a 2ª criança não repete os códigos da 1ª (se a lista dá);
//   - a posição só anda quando o treino é CONCLUÍDO; abandonar não anda; falhar ao gravar a posição não impede o
//     registro da conclusão (aviso);
//   - trocar a lista aposenta a antiga (nunca apaga) e as crianças continuam na posição;
//   - sem o 009: lista de demonstração; o repositório (Supabase falso e modo local).
import assert from "node:assert/strict";
import test from "node:test";
import { fakeSupabaseKids, memoryStorage } from "./helpers/fake-cloud.mjs";
import { LUGARES_DEMONSTRACAO } from "../src/funcionalidades/kids/dados/lugares-demonstracao.mjs";
import { codigosDosBaus, embaralharLugares, idsDosBaus, lerPlanilhaDeLugares, posicaoDepoisDoTreino, posicaoSemRepetir } from "../src/funcionalidades/kids/lugares-baus.mjs";
import { criarMissao } from "../src/funcionalidades/kids/missao.mjs";
import { bauDaParada, conferirSenha } from "../src/funcionalidades/kids/encontros.mjs";
import { concluirSessao, confirmarDado, criarSessao, entrarParada, reservarExercicio, terminarParada, sessaoDoJson, sessaoParaJson } from "../src/funcionalidades/kids/sessao.mjs";
import { sessaoReiniciada } from "../src/funcionalidades/kids/reinicio.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../src/funcionalidades/kids/repositorio-kids.mjs";

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const A = { exercicio_id: ID(11), nome: "Agachamento", medida: "repeticoes", quantidade: 10 };
const bloco = () => ({ tipo: "bloco", series: 1, modo: "voltas", exercicios: [A] });
const treinoDe = (n) => ({ id: ID(21), nome: "Treino", nevoa: 15, itens: Array.from({ length: n }, bloco) });
const ANA = { id: ID(1), nome: "Ana", personagem: "unicornio" };
const BIA = { id: ID(2), nome: "Bia", personagem: "unicornio-azul" };
/** Lista inventada de n lugares (L1..Ln). */
const inventada = (n) => Array.from({ length: n }, (_, i) => ({ id: `L${i + 1}`, lugar: `lugar inventado ${i + 1}`, charada: `charada inventada ${i + 1}`, senha: String(10 + i) }));
/** "Cripto" de teste: getRandomValues determinístico e randomUUID em sequência (única no arquivo inteiro). */
let u = 0;
function criptoFalso(valores = [7, 3, 11, 5, 2, 13, 1, 9]) {
  let i = 0;
  return {
    getRandomValues(a) { for (let k = 0; k < a.length; k += 1) { a[k] = valores[i % valores.length] * 2654435761 >>> 0; i += 1; } return a; },
    randomUUID() { u += 1; return `00000000-0000-4000-9000-${String(u).padStart(12, "0")}`; },
  };
}

test("planilha colada: tabulação (a do Excel), «;» e «,» com aspas; cabeçalho com «lugar» sai; linha vazia sai", () => {
  const tab = "Lugar\tCharada\tSenha\nembaixo do banco\tSou de madeira, sente em mim!\t12\n\n  atrás do quadro \t Olhe atrás de mim \t 345 \n";
  const r = lerPlanilhaDeLugares(tab);
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.linhas, [
    { linha: 2, lugar: "embaixo do banco", charada: "Sou de madeira, sente em mim!", senha: "12" },
    { linha: 4, lugar: "atrás do quadro", charada: "Olhe atrás de mim", senha: "345" },
  ]);
  const pv = lerPlanilhaDeLugares("lugar;charada;senha\nna caixa;Abra a tampa; olhe dentro;7\n");
  assert.deepEqual(pv.linhas, [{ linha: 2, lugar: "na caixa", charada: "Abra a tampa; olhe dentro", senha: "7" }], "o meio inteiro é a charada");
  const csv = lerPlanilhaDeLugares('na janela,"Sou de vidro, olhe em mim!",88\r\n"no ""cantinho""",Procure ali,9\r\n');
  assert.deepEqual(csv.linhas.map((l) => [l.lugar, l.charada, l.senha]), [["na janela", "Sou de vidro, olhe em mim!", "88"], ['no "cantinho"', "Procure ali", "9"]]);
  // cabeçalho só na primeira linha com texto
  assert.equal(lerPlanilhaDeLugares("\n\nLUGAR\tCHARADA\tSENHA\na\tb\t1").linhas.length, 1);
  // sem cabeçalho, a 1ª linha com «lugar» no nome do lugar (e senha de números) é um lugar, não cabeçalho
  // (achado do teste de navegador de 26/12/2026: o 1º baú sumia calado)
  const semCabecalho = lerPlanilhaDeLugares("Lugar do sofá\tOlhe embaixo\t12\nlugar da porta\tAtrás de mim\t34");
  assert.deepEqual(semCabecalho.linhas.map((l) => l.lugar), ["Lugar do sofá", "lugar da porta"]);
  assert.deepEqual(semCabecalho.erros, []);
});

test("planilha: erros por linha em português (vazio, senha longa ou com letra); senha repetida é aviso, não erro", () => {
  const r = lerPlanilhaDeLugares([
    "lugar\tcharada\tsenha",
    "\tcharada sem lugar\t11",
    "lugar sem charada\t\t12",
    "lugar sem senha\tcharada\t",
    "senha comprida\tcharada\t1234567890123",
    "senha com letra\tcharada\t1a",
    "certo um\tcharada\t55",
    "certo dois\tcharada\t55",
    "só uma coluna",
  ].join("\n"));
  assert.deepEqual(r.erros, [
    { linha: 2, mensagem: "Linha 2: falta o lugar." },
    { linha: 3, mensagem: "Linha 3: falta a charada." },
    { linha: 4, mensagem: "Linha 4: falta a senha." },
    { linha: 5, mensagem: "Linha 5: a senha tem mais de 12 caracteres." },
    { linha: 6, mensagem: "Linha 6: a senha só pode ter números (o teclado do jogo só tem números)." },
    { linha: 9, mensagem: "Linha 9: falta a charada." },
  ]);
  assert.deepEqual(r.linhas.map((l) => l.lugar), ["certo um", "certo dois"]);
  assert.deepEqual(r.avisos, ["As linhas 7 e 8 têm a mesma senha."], "o aviso não mostra a senha");
  assert.deepEqual(lerPlanilhaDeLugares("").linhas, []);
});

test("embaralhar UMA vez (gerador criptográfico): mesma lista, outra ordem, sem perder nem repetir", () => {
  const l = inventada(8);
  const e = embaralharLugares(l, criptoFalso());
  assert.deepEqual([...e].sort((a, b) => a.id.localeCompare(b.id)), [...l].sort((a, b) => a.id.localeCompare(b.id)));
  assert.notDeepEqual(e.map((x) => x.id), l.map((x) => x.id));
  assert.deepEqual(l.map((x) => x.id), ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"], "a entrada não muda");
  // com o gerador de verdade também
  assert.equal(new Set(embaralharLugares(l).map((x) => x.id)).size, 8);
});

test("o k-ésimo baú recebe lugares[(posicao + k) mod n], com o retrato; a posição volta ao começo; vazia = demonstração", () => {
  const lugares = inventada(5);
  const m = criarMissao(treinoDe(6), 3, { lugares, posicao: 3 }); // 6 blocos = 3 baús
  const baus = m.paradas.filter((p) => p.tipo === "bau");
  assert.equal(baus.length, 3);
  assert.deepEqual(baus.map((p) => p.lugarReal), ["L4", "L5", "L1"], "passou do fim: volta ao começo");
  assert.deepEqual(baus[0].bau, { lugar: "lugar inventado 4", charada: "charada inventada 4", senha: "13" });
  assert.equal(m.posicaoBaus, 3);
  assert.deepEqual(codigosDosBaus(3, 3, lugares), ["L4", "L5", "L1"]);
  assert.deepEqual(codigosDosBaus(12, 2, lugares), ["L3", "L4"], "posição muito depois do fim");
  // sem lista: a de demonstração, posição 0
  const d = criarMissao(treinoDe(2), 3);
  assert.equal(d.posicaoBaus, 0);
  assert.deepEqual(d.paradas.filter((p) => p.tipo === "bau").map((p) => p.lugarReal), [LUGARES_DEMONSTRACAO[0].id]);
  assert.equal(posicaoDepoisDoTreino({ missao: m }), 6);
  assert.equal(posicaoDepoisDoTreino({ missao: { baus: 2, paradas: [] } }), null, "partida de antes deste lote: não anda");
});

test("o painel do baú lê o retrato; sem retrato, o id na lista atual; sem os dois, o primeiro da lista; senha de qualquer tamanho", () => {
  const lista = inventada(3);
  assert.deepEqual(bauDaParada({ lugarReal: "L2", bau: { lugar: "x", charada: "y", senha: "4321" } }, lista), { lugar: "x", charada: "y", senha: "4321" });
  assert.deepEqual(bauDaParada({ lugarReal: "L2" }, lista), { lugar: "lugar inventado 2", charada: "charada inventada 2", senha: "11" });
  assert.deepEqual(bauDaParada({ lugarReal: "sumiu" }, lista), { lugar: "lugar inventado 1", charada: "charada inventada 1", senha: "10" });
  // partida de antes deste lote, sem lista nenhuma: a de demonstração pelo id (os ids de antes)
  assert.equal(bauDaParada({ lugarReal: "geladeira" }, []).senha, LUGARES_DEMONSTRACAO.find((l) => l.id === "geladeira").senha);
  assert.equal(conferirSenha({ senha: "4321" }, " 4321 "), true);
  assert.equal(conferirSenha({ senha: "4321" }, "432"), false);
  assert.equal(conferirSenha({ senha: "7" }, "7"), true);
  assert.equal(conferirSenha({ senha: "" }, ""), false);
});

test("mesma rodada: a 2ª criança não repete os códigos da 1ª (anda só a posição DESTA rodada); lista curta aceita repetir", () => {
  const lugares = inventada(6);
  const usados = new Set(codigosDosBaus(0, 2, lugares)); // a 1ª criança: L1, L2
  assert.equal(posicaoSemRepetir({ posicao: 1, baus: 2, lugares, usados }), 2, "em 1 (L2, L3) repete L2: vai para 2 (L3, L4)");
  assert.equal(posicaoSemRepetir({ posicao: 3, baus: 2, lugares, usados }), 3, "L4, L5: fica onde está");
  assert.equal(posicaoSemRepetir({ posicao: 5, baus: 2, lugares, usados }), 8, "L6+L1, L1, L2 repetem: anda até L3, L4");
  assert.equal(posicaoSemRepetir({ posicao: 1, baus: 2, lugares: inventada(2), usados }), 1, "a lista não dá: aceita repetir");
  assert.equal(posicaoSemRepetir({ posicao: 1, baus: 0, lugares, usados }), 1, "sem baú: nada a conferir");
  // os códigos de uma sessão (para quem já está na rodada: as abas abertas e as partidas que continuam)
  const s = criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(4), semente: 2, baus: { lugares, posicao: 4 } });
  assert.deepEqual(idsDosBaus(s), ["L5", "L6"]);
});

/** Joga a sessão até o fim (todas as paradas e o Professor), só com as regras puras. */
function jogada(s, t0 = Date.UTC(2026, 11, 26, 10)) {
  s = confirmarDado(s, t0);
  for (const p of s.missao.paradas) s = terminarParada(reservarExercicio(entrarParada(s, p.id)), p.tipo === "bau" ? "aberto" : p.tipo === "monstro" ? "derrotado" : "achada", t0 + 60_000);
  return concluirSessao(s, t0 + 120_000);
}

test("reiniciar a partida: mesmos códigos dos baús e a mesma posição usada (a posição não anda)", () => {
  const s = criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(6), semente: 2, baus: { lugares: inventada(9), posicao: 7 } });
  const nova = sessaoReiniciada(s, { id: ID(301), semente: 99 });
  assert.deepEqual(idsDosBaus(nova), idsDosBaus(s));
  assert.deepEqual(nova.missao.paradas.filter((p) => p.tipo === "bau").map((p) => p.bau), s.missao.paradas.filter((p) => p.tipo === "bau").map((p) => p.bau));
  assert.equal(nova.missao.posicaoBaus, 7);
});

test("partida salva de antes deste lote (baú só com o id): abre e fecha igual (a senha é a da demonstração de antes)", () => {
  const s = criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(4), semente: 8 });
  const antes = s.missao.paradas.filter((p) => p.tipo === "bau").map((p) => bauDaParada(p, []).senha);
  const json = JSON.parse(JSON.stringify(sessaoParaJson({ ...s, fase: "jogo" })));
  for (const p of json.missao.paradas) delete p.bau;
  delete json.missao.posicaoBaus;
  const lida = sessaoDoJson(json);
  assert.deepEqual(lida.missao.paradas.filter((p) => p.tipo === "bau").map((p) => bauDaParada(p, []).senha), antes);
  const fim = jogada({ ...lida, fase: "dado" });
  assert.equal(fim.fase, "fim");
  assert.equal(posicaoDepoisDoTreino(fim), null, "sem a posição usada, não anda");
});

const adaptadores = [
  ["Supabase falso com o 009", () => { const f = fakeSupabaseKids({ com009: true }); return { f, repo: criarRepositorioKids(remotoKidsSupabase(f.supabase)) }; }],
  ["local (appStorage)", () => { const st = memoryStorage(); return { st, repo: criarRepositorioKids(remotoKidsLocal(st)) }; }],
];
const linhas = (n) => inventada(n).map(({ lugar, charada, senha }) => ({ lugar, charada, senha }));
for (const [nome, criar] of adaptadores) {
  test(`${nome}: importar embaralha uma vez (ordem 1..M); trocar a lista aposenta a antiga sem apagar; posições ficam`, async () => {
    const { f, st, repo } = criar();
    const inicio = await repo.lugaresDosBaus();
    if (f) assert.deepEqual(inicio, { lugares: [], demo: false }, "nuvem com o 009 e sem lista: vazia");
    else { assert.equal(inicio.demo, true, "modo local sem lista: a de demonstração"); assert.equal(inicio.lugares.length, 8); }
    await repo.criarPraticante(ANA);
    assert.equal(await repo.lerPosicao(ANA.id), 0);
    await repo.gravarPosicao(ANA.id, 4);
    assert.equal(await repo.lerPosicao(ANA.id), 4);

    assert.deepEqual(await repo.importarLugares(linhas(5), criptoFalso()), { importados: 5, aposentados: 0 });
    const l1 = await repo.listarLugares();
    assert.equal(l1.length, 5);
    assert.deepEqual(l1.map((l) => l.ordem), [1, 2, 3, 4, 5]);
    assert.notDeepEqual(l1.map((l) => l.lugar), linhas(5).map((l) => l.lugar), "embaralhada");
    assert.deepEqual(l1.map((l) => l.lugar).sort(), linhas(5).map((l) => l.lugar).sort());
    // ler de novo dá a MESMA ordem (embaralha uma vez só, na importação)
    assert.deepEqual((await repo.listarLugares()).map((l) => l.id), l1.map((l) => l.id));
    assert.equal((await repo.lugaresDosBaus()).demo, false);

    assert.deepEqual(await repo.importarLugares(linhas(3), criptoFalso([5, 1])), { importados: 3, aposentados: 5 });
    assert.equal((await repo.listarLugares()).length, 3);
    const guardados = f ? [...f.state.tabelas.kids_lugares_reais.values()] : JSON.parse(st.getItem("terra-kids-lugares-v1"));
    assert.equal(guardados.length, 8, "a antiga continua guardada (aposentada)");
    assert.equal(guardados.filter((l) => l.ativo === false).length, 5);
    assert.equal(await repo.lerPosicao(ANA.id), 4, "a criança continua onde estava");
    await assert.rejects(repo.importarLugares([]), (e) => e.tipo === "invalido");
    await assert.rejects(repo.importarLugares([{ lugar: "x", charada: "", senha: "1" }]), (e) => e.tipo === "invalido");
  });

  test(`${nome}: a posição só anda quando o treino é CONCLUÍDO (posição usada + baús); abandonar não anda`, async () => {
    const { repo } = criar();
    await repo.criarPraticante(ANA);
    await repo.importarLugares(linhas(5), criptoFalso());
    const lugares = await repo.listarLugares();
    await repo.gravarPosicao(ANA.id, 3);
    // abandonar: não anda
    const s1 = confirmarDado(criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(6), semente: 2, baus: { lugares, posicao: await repo.lerPosicao(ANA.id) } }), Date.UTC(2026, 11, 26, 9));
    await repo.abandonarSessao(s1, Date.UTC(2026, 11, 26, 9, 5));
    assert.equal(await repo.lerPosicao(ANA.id), 3);
    // concluir: 3 + 3 baús = 6 (passa do fim da lista de 5: o próximo treino volta ao começo)
    const s2 = jogada(criarSessao({ id: ID(301), praticante: ANA, treino: treinoDe(6), semente: 2, baus: { lugares, posicao: 3 } }));
    assert.deepEqual(idsDosBaus(s2), [lugares[3].id, lugares[4].id, lugares[0].id]);
    assert.deepEqual(await repo.salvarSessao(s2), { ok: true });
    assert.equal(await repo.lerPosicao(ANA.id), 6);
    // gravar de novo a mesma conclusão (duplo clique, "Tentar de novo"): não anda outra vez
    await repo.salvarSessao(s2);
    assert.equal(await repo.lerPosicao(ANA.id), 6);
    // uma conclusão antiga que chega depois não faz a posição voltar
    await repo.salvarSessao(jogada(criarSessao({ id: ID(302), praticante: ANA, treino: treinoDe(2), semente: 2, baus: { lugares, posicao: 0 } })));
    assert.equal(await repo.lerPosicao(ANA.id), 6);
  });
}

test("Supabase falso: falhar ao gravar a posição NÃO impede o registro da conclusão (volta um aviso)", async () => {
  const f = fakeSupabaseKids({ com009: true });
  const repo = criarRepositorioKids(remotoKidsSupabase(f.supabase));
  await repo.criarPraticante(ANA);
  f.state.falharUpdate = "kids_praticantes";
  const s = jogada(criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(2), semente: 2, baus: { lugares: inventada(4), posicao: 1 } }));
  const r = await repo.salvarSessao(s);
  assert.equal(r.ok, true);
  assert.match(r.avisoBaus, /O treino foi registrado, mas não consegui guardar a posição dos baús/);
  assert.equal((await repo.listarSessoes(ANA.id)).length, 1, "a conclusão está no histórico");
  assert.equal(await repo.lerPosicao(ANA.id), 0);
});

test("Supabase falso SEM o 009 (o banco de hoje): baús da lista de demonstração; importar recusa; a posição não é gravada", async () => {
  const f = fakeSupabaseKids();
  const repo = criarRepositorioKids(remotoKidsSupabase(f.supabase));
  await repo.criarPraticante(ANA);
  assert.equal(await repo.estado009(), false);
  const r = await repo.lugaresDosBaus();
  assert.equal(r.demo, true);
  assert.deepEqual(r.lugares.map((l) => l.id), LUGARES_DEMONSTRACAO.map((l) => l.id));
  await assert.rejects(repo.importarLugares(linhas(2)), (e) => e.tipo === "falta009");
  assert.equal(await repo.lerPosicao(ANA.id), 0);
  const s = jogada(criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(2), semente: 2, baus: { lugares: r.lugares, posicao: 0 } }));
  assert.deepEqual(await repo.salvarSessao(s), { ok: true });
  assert.equal(f.state.chamadas.filter((c) => c.startsWith("update:kids_praticantes")).length, 0, "nada de bau_pos sem a coluna");
});

test("na mesma rodada, duas crianças: códigos diferentes (a posição da rodada anda; a gravada não)", async () => {
  const f = fakeSupabaseKids({ com009: true });
  const repo = criarRepositorioKids(remotoKidsSupabase(f.supabase));
  for (const c of [ANA, BIA]) await repo.criarPraticante(c);
  await repo.importarLugares(linhas(8), criptoFalso());
  const lugares = await repo.listarLugares();
  await repo.gravarPosicao(BIA.id, 1); // a Ana está em 0
  const sa = criarSessao({ id: ID(300), praticante: ANA, treino: treinoDe(4), semente: 2, baus: { lugares, posicao: await repo.lerPosicao(ANA.id) } });
  const pb = posicaoSemRepetir({ posicao: await repo.lerPosicao(BIA.id), baus: 2, lugares, usados: new Set(idsDosBaus(sa)) });
  const sb = criarSessao({ id: ID(301), praticante: BIA, treino: treinoDe(4), semente: 3, baus: { lugares, posicao: pb } });
  assert.equal(pb, 2);
  assert.equal(new Set([...idsDosBaus(sa), ...idsDosBaus(sb)]).size, 4, "nenhum código repetido");
  assert.equal(sb.missao.posicaoBaus, 2, "a posição usada vai na missão (e na partida salva)");
  assert.equal(await repo.lerPosicao(BIA.id), 1, "a gravada não mudou");
});

// Ensaio de ponta a ponta (M-20261225-02), pelo repositório, como o app faz: o professor salva um treino de 3 blocos
// em 2 mapas e importa a lista; a criança joga até o fim; a conclusão grava o registro e anda a posição.
for (const [nome, criar] of adaptadores) {
  test(`ensaio de ponta a ponta (${nome}): treino de 3 blocos em 2 mapas, jogado até o fim; só os 2 mapas; a posição anda; o histórico sem senha`, async () => {
    const { f, st, repo } = criar();
    await repo.criarExercicio({ id: A.exercicio_id, nome: A.nome, medida: A.medida });
    await repo.criarPraticante(ANA);
    assert.equal(await repo.estado009(), true);
    const salvo = await repo.salvarTreino({ ...treinoDe(3), biomas: ["floresta", "gelo"], arquivado: false });
    assert.deepEqual(salvo.biomas, ["gelo", "floresta"]);
    const [treino] = await repo.listarTreinos();
    assert.deepEqual(treino.biomas, ["gelo", "floresta"], "voltou do banco com os 2 mapas");
    await repo.importarLugares(linhas(5), criptoFalso());
    const { lugares, demo } = await repo.lugaresDosBaus();
    assert.equal(demo, false);
    const posicao = await repo.lerPosicao(ANA.id);
    for (let semente = 1; semente <= 12; semente += 1) {
      const s = jogada(criarSessao({ id: ID(400 + semente), praticante: ANA, treino, semente, baus: { lugares, posicao: await repo.lerPosicao(ANA.id) } }));
      assert.ok(s.missao.paradas.every((p) => p.bioma === "gelo" || p.bioma === "floresta"), `semente ${semente}: nenhuma parada fora dos 2 mapas`);
      const antes = await repo.lerPosicao(ANA.id);
      const baus = s.missao.paradas.filter((p) => p.tipo === "bau").length;
      assert.deepEqual(await repo.salvarSessao(s), { ok: true });
      assert.equal(await repo.lerPosicao(ANA.id), antes + baus, `semente ${semente}: a posição andou ${baus}`);
    }
    assert.ok((await repo.lerPosicao(ANA.id)) > posicao);
    const historico = f ? [...f.state.tabelas.kids_sessoes.values()] : JSON.parse(st.getItem("terra-kids-sessoes-v1"));
    assert.equal(historico.length, 12);
    assert.ok(!JSON.stringify(historico).includes("\"senha\""), "o histórico não guarda senha");
    assert.deepEqual((await repo.listarTreinos())[0].biomas, ["gelo", "floresta"], "jogar não muda o treino salvo");
  });
}
