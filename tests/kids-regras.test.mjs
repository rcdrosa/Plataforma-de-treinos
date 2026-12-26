// Jogo Kids: regras puras (dado da missão, paradas, baú, pedra-papel-tesoura, placar, abas, arquivos).
// Executa as funções; nada aqui abre navegador.
import assert from "node:assert/strict";
import test from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { BIOMAS, LUGARES_PARADA, SEQUENCIAS_MONSTRO } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { LUGARES_DEMONSTRACAO } from "../src/funcionalidades/kids/dados/lugares-demonstracao.mjs";
import { criarAleatorio, criarMissao, dividirMissao, faceDoResultado, facesDoDado, sortearParadas } from "../src/funcionalidades/kids/missao.mjs";
import { concluirExercicioMonstro, concluirTarefinha, conferirSenha, jogar, novoEncontroMonstro, resultadoJogada } from "../src/funcionalidades/kids/encontros.mjs";
import { calcularPlacar, concluirSessao, confirmarDado, criarSessao, entrarParada, paradasPendentes, professorVisivel, reservarExercicio, resumoConclusao, sairDaParada, terminarParada, textoDuracao } from "../src/funcionalidades/kids/sessao.mjs";
import { abaAtiva, adicionarAba, ativarAba, atualizarAba, criarGrupo, fecharAba, grupoDoTexto, grupoParaTexto, tempos, tirarAba } from "../src/funcionalidades/kids/abas.mjs";
import { planoDeCarga, nomeDeArquivoValido } from "../src/funcionalidades/kids/arquivos-kids.mjs";
import { revelarEmVolta } from "../src/funcionalidades/kids/nevoa.mjs";

const treinoDe = (n) => ({ id: "t1", nome: "Treino", nevoa: 15, itens: Array.from({ length: n }, (_, i) => ({ tipo: "Força", exercicio: `Ex ${i + 1}`, repeticoes: 10 + i })) });
const praticante = { id: "p1", nome: "Lia", personagem: "unicornio" };

// Planeta Terrinha (21/12): o dado é um D20 com as faces 1..N+2 repetidas, e cai SEMPRE em N. A divisão saiu do dado:
// baús = arredondar para cima (N/2), monstros = o resto, +1 figurinha (DIVISAO_MISSAO). Estes dois testes substituem os
// dois do dado de 1 a 6 ("cada face fecha N" e "a face muda a divisão"), com a mesma força: cada N de 1 a 20 é
// conferido por inteiro, e o sorteio das paradas continua variando com a semente e repetindo com a mesma.
test("dado D20: para N de 1 a 20, 20 faces com 1..N+2 repetidos (até 20), o N aparece e o resultado é sempre N", () => {
  for (let n = 1; n <= 20; n += 1) {
    const faces = facesDoDado(n);
    const maior = Math.min(n + 2, 20);
    assert.equal(faces.length, 20, `N=${n}`);
    assert.deepEqual([...new Set(faces)].sort((a, b) => a - b), Array.from({ length: maior }, (_, i) => i + 1), `N=${n}: todos de 1 a ${maior}`);
    assert.ok(faces.every((f) => Number.isInteger(f) && f >= 1 && f <= maior), `N=${n}`);
    const contagem = Array.from({ length: maior }, (_, i) => faces.filter((f) => f === i + 1).length);
    assert.ok(Math.max(...contagem) - Math.min(...contagem) <= 1, `N=${n}: repetidos por igual ${contagem}`);
    assert.ok(faces.includes(n), `N=${n} aparece`);
    const face = faceDoResultado(faces, n);
    assert.equal(faces[face], n, `N=${n}: o dado para na face que mostra N`);
    for (let semente = 1; semente <= 15; semente += 1) assert.equal(criarMissao(treinoDe(n), semente).dado, n, `N=${n} semente=${semente}`);
  }
  assert.throws(() => facesDoDado(0));
  assert.throws(() => facesDoDado(21), /no máximo 20/, "o treino tem no máximo 20 exercícios");
});

test("divisão: baús = arredondar para cima (N/2), monstros = o resto, sempre 1 figurinha; a semente repete e muda as paradas", () => {
  for (let n = 1; n <= 20; n += 1) {
    const d = dividirMissao(n);
    assert.deepEqual(d, { baus: Math.ceil(n / 2), monstros: n - Math.ceil(n / 2), figurinha: 1 }, `N=${n}`);
    const m = criarMissao(treinoDe(n), 99);
    assert.deepEqual([m.baus, m.monstros, m.figurinha], [d.baus, d.monstros, 1], `N=${n}: a missão usa a divisão`);
  }
  assert.deepEqual(dividirMissao(1), { baus: 1, monstros: 0, figurinha: 1 });
  assert.deepEqual(dividirMissao(2), { baus: 1, monstros: 1, figurinha: 1 });
  assert.deepEqual(dividirMissao(5), { baus: 3, monstros: 2, figurinha: 1 });
  assert.throws(() => dividirMissao(0));
  assert.deepEqual(criarMissao(treinoDe(6), 1234), criarMissao(treinoDe(6), 1234));
  const arranjos = new Set(Array.from({ length: 30 }, (_, i) => criarMissao(treinoDe(4), i + 1).paradas.map((p) => `${p.tipo}@${p.id}`).join(",")));
  assert.ok(arranjos.size >= 20, `sementes diferentes mudam as paradas: ${arranjos.size} de 30`);
});

test("paradas: lugares marcados sem repetir, espalhadas pelos biomas (diferença máxima de 1), baús com charada e monstros com sequência", () => {
  for (let semente = 1; semente <= 40; semente += 1) {
    const n = 1 + (semente % 20);
    const m = criarMissao(treinoDe(n), semente);
    assert.equal(m.paradas.length, n + 1);
    const ids = m.paradas.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length, "sem lugar repetido");
    const porBioma = BIOMAS.map((b) => m.paradas.filter((p) => p.bioma === b).length);
    assert.ok(Math.max(...porBioma) - Math.min(...porBioma) <= 1, `espalhadas: ${porBioma}`);
    for (const p of m.paradas) {
      const lugar = LUGARES_PARADA[p.bioma].find((l) => l.n === p.n);
      assert.ok(lugar && lugar.x === p.x && lugar.y === p.y, `lugar marcado: ${p.id}`);
      // sem lista dada: a de demonstração (M-20261225-02), com o retrato do lugar
      if (p.tipo === "bau") { const l = LUGARES_DEMONSTRACAO.find((x) => x.id === p.lugarReal); assert.ok(l); assert.deepEqual(p.bau, { lugar: l.lugar, charada: l.charada, senha: l.senha }); }
      if (p.tipo === "monstro") assert.ok(p.sequencia >= 0 && p.sequencia < SEQUENCIAS_MONSTRO.length);
    }
    assert.equal(m.paradas.filter((p) => p.tipo === "bau").length, m.baus);
    assert.equal(m.paradas.filter((p) => p.tipo === "monstro").length, m.monstros);
    assert.equal(m.paradas.filter((p) => p.tipo === "figurinha").length, 1);
  }
  assert.throws(() => sortearParadas({ baus: 30, monstros: 0, figurinha: 1 }, criarAleatorio(1)), /lugares insuficientes/);
});

test("baú: só a senha certa abre (tentativas ilimitadas)", () => {
  const l = LUGARES_DEMONSTRACAO[0];
  assert.equal(conferirSenha(l, "00"), false);
  assert.equal(conferirSenha(l, ""), false);
  assert.equal(conferirSenha(l, `${l.senha}0`), false);
  assert.equal(conferirSenha(l, l.senha), true);
});

test("pedra, papel e tesoura: regras de quem ganha", () => {
  assert.equal(resultadoJogada("pedra", "tesoura"), "vitoria");
  assert.equal(resultadoJogada("tesoura", "papel"), "vitoria");
  assert.equal(resultadoJogada("papel", "pedra"), "vitoria");
  assert.equal(resultadoJogada("pedra", "papel"), "derrota");
  assert.equal(resultadoJogada("papel", "papel"), "empate");
});

// Acha a jogada que dá o resultado pedido contra a próxima letra da sequência.
const escolhaPara = (estado, quero) => {
  const letra = { P: "pedra", A: "papel", T: "tesoura" }[estado.sequencia[estado.cursor % estado.sequencia.length]];
  return ["pedra", "papel", "tesoura"].find((c) => resultadoJogada(c, letra) === quero);
};

test("monstro: exercício primeiro; empate repete sem contar; vitória derrota o monstro", () => {
  let s = novoEncontroMonstro(3);
  assert.equal(jogar(s, "pedra").jogada, null, "antes do exercício não joga");
  s = concluirExercicioMonstro(s);
  for (let i = 0; i < 5; i += 1) { ({ estado: s } = jogar(s, escolhaPara(s, "empate"))); }
  assert.equal(s.partidas, 0, "empates não contam");
  assert.equal(s.fase, "jogar");
  ({ estado: s } = jogar(s, escolhaPara(s, "vitoria")));
  assert.equal(s.fase, "fim"); assert.equal(s.resultado, "derrotado"); assert.equal(s.partidas, 1);
  assert.equal(jogar(s, "pedra").jogada, null, "depois do fim não joga mais");
});

test("monstro: perdeu a 1ª = tarefinha e 2ª partida; perdeu a 2ª = vai embora sem ser derrotado; máximo 2 partidas", () => {
  let s = concluirExercicioMonstro(novoEncontroMonstro(0));
  ({ estado: s } = jogar(s, escolhaPara(s, "derrota")));
  assert.equal(s.fase, "tarefinha");
  assert.equal(jogar(s, "pedra").jogada, null, "na tarefinha não joga");
  s = concluirTarefinha(s);
  ({ estado: s } = jogar(s, escolhaPara(s, "empate")));
  assert.equal(s.partidas, 1);
  ({ estado: s } = jogar(s, escolhaPara(s, "derrota")));
  assert.equal(s.fase, "fim"); assert.equal(s.resultado, "foi-embora"); assert.equal(s.partidas, 2);
  // ganhar a 2ª também termina
  let v = concluirExercicioMonstro(novoEncontroMonstro(7));
  ({ estado: v } = jogar(v, escolhaPara(v, "derrota"))); v = concluirTarefinha(v);
  ({ estado: v } = jogar(v, escolhaPara(v, "vitoria")));
  assert.equal(v.resultado, "derrotado"); assert.equal(v.partidas, 2);
});

test("monstro: há pelo menos 30 sequências gravadas, todas válidas", () => {
  assert.ok(SEQUENCIAS_MONSTRO.length >= 30);
  for (const s of SEQUENCIAS_MONSTRO) assert.match(s, /^[PAT]{8}$/);
});

/** Faz uma parada inteira (baú com a senha certa, monstro vencendo, figurinha). */
function fazerParada(sessao, p, agora) {
  let s = entrarParada(sessao, p.id);
  if (p.tipo === "figurinha") return terminarParada(s, "achada", agora);
  s = reservarExercicio(s);
  return terminarParada(s, p.tipo === "bau" ? "aberto" : "derrotado", agora);
}

test("sessão: exercícios na ordem da prescrição, pela ordem em que a criança encontra as paradas; sair do baú antes da senha não gasta exercício", () => {
  let s = confirmarDado(criarSessao({ id: "s1", praticante, treino: treinoDe(5), semente: 99 }), Date.UTC(2026, 11, 21, 10));
  const exercicioDe = s.missao.paradas.filter((p) => p.tipo !== "figurinha");
  // entra no primeiro baú e sai sem a senha
  const bau = exercicioDe.find((p) => p.tipo === "bau");
  s = sairDaParada(entrarParada(s, bau.id));
  assert.equal(s.proximoExercicio, 0);
  // faz na ordem inversa da lista: o 1º encontrado leva o exercício 0, e assim por diante
  const ordem = [...exercicioDe].reverse();
  ordem.forEach((p, k) => {
    s = reservarExercicio(entrarParada(s, p.id));
    s = reservarExercicio(s); // de novo: não gasta outro
    assert.equal(s.encontro.exercicio, k);
    s = terminarParada(s, p.tipo === "bau" ? "aberto" : "derrotado", Date.UTC(2026, 11, 21, 10, k + 1));
  });
  assert.deepEqual(s.eventos.map((e) => e.exercicio), [0, 1, 2, 3, 4]);
  // terminar de novo uma parada feita não muda nada
  const antes = s.eventos.length;
  s = terminarParada(entrarParada(s, ordem[0].id), "aberto", Date.UTC(2026, 11, 21, 11));
  assert.equal(s.eventos.length, antes);
});

test("placar: conta baús e monstros, diz onde achou, mostra o bioma do último que falta e chama o Professor Terra no fim", () => {
  let s = confirmarDado(criarSessao({ id: "s2", praticante, treino: treinoDe(3), semente: 5 }), Date.UTC(2026, 11, 21, 10));
  const ps = s.missao.paradas;
  let pl = calcularPlacar(s);
  assert.equal(pl.baus.total + pl.monstros.total, 3);
  assert.equal(pl.faltam, 4);
  assert.equal(pl.ultimoFaltando, null);
  assert.equal(professorVisivel(s), false);
  for (const p of ps.slice(0, 3)) s = fazerParada(s, p, Date.UTC(2026, 11, 21, 10, 5));
  pl = calcularPlacar(s);
  assert.equal(pl.faltam, 1);
  assert.deepEqual(pl.ultimoFaltando, { tipo: ps[3].tipo, bioma: ps[3].bioma });
  assert.deepEqual(pl.achados.map((a) => a.bioma), ps.slice(0, 3).map((p) => p.bioma));
  assert.equal(concluirSessao(s, Date.UTC(2026, 11, 21, 10, 30)).fase, "jogo", "sem tudo feito, o Professor não encerra");
  s = fazerParada(s, ps[3], Date.UTC(2026, 11, 21, 10, 20));
  pl = calcularPlacar(s);
  assert.equal(pl.tudoFeito, true);
  assert.equal(professorVisivel(s), true);
  assert.deepEqual(paradasPendentes(s, ps[0].bioma), []);
  s = concluirSessao(s, Date.UTC(2026, 11, 21, 10, 42, 30));
  assert.equal(s.fase, "fim");
  const r = resumoConclusao(s);
  assert.equal(r.porcentagemTreino, 100);
  assert.equal(r.tempoTotalMs, (42 * 60 + 30) * 1000);
  assert.equal(r.figurinha, true);
  assert.equal(textoDuracao(r.tempoTotalMs), "42 min 30 s");
  assert.equal(textoDuracao(3_900_000), "1 h 05 min");
});

test("placar: monstro que vai embora conta como encontrado, mas não como derrotado; o treino continua 100%", () => {
  let s = confirmarDado(criarSessao({ id: "s3", praticante, treino: treinoDe(4), semente: 77 }), 0);
  for (const p of s.missao.paradas) {
    s = entrarParada(s, p.id);
    if (p.tipo !== "figurinha") s = reservarExercicio(s);
    s = terminarParada(s, p.tipo === "monstro" ? "foi-embora" : p.tipo === "bau" ? "aberto" : "achada", 1000);
  }
  const pl = calcularPlacar(s);
  assert.equal(pl.monstros.feitos, pl.monstros.total);
  assert.equal(pl.monstros.derrotados, 0);
  s = concluirSessao(s, 60_000);
  assert.equal(resumoConclusao(s).porcentagemTreino, 100);
  assert.equal(resumoConclusao(s).monstrosDerrotados, 0);
});

test("abas: cada criança com seu sorteio; trocar de aba pausa a outra e guarda tudo (névoa, parada aberta, relógio)", () => {
  const t0 = Date.UTC(2026, 11, 21, 9);
  let g = criarGrupo();
  const a = criarSessao({ id: "a", praticante, treino: treinoDe(6), semente: 11 });
  const b = criarSessao({ id: "b", praticante: { id: "p2", nome: "Téo", personagem: "unicornio-azul" }, treino: treinoDe(6), semente: 2222 });
  assert.notDeepEqual(a.missao.paradas, b.missao.paradas, "sorteios diferentes");
  g = adicionarAba(g, a, t0);
  g = atualizarAba(g, confirmarDado(abaAtiva(g), t0));
  // A anda e abre névoa; entra numa parada
  const sa = abaAtiva(g);
  revelarEmVolta(sa.mapa.nevoas.vila, 836, 620, 15);
  g = atualizarAba(g, entrarParada(sa, sa.missao.paradas[0].id));
  // 10 min depois, entra B
  g = adicionarAba(g, b, t0 + 600_000);
  g = atualizarAba(g, confirmarDado(abaAtiva(g), t0 + 600_000));
  // 5 min com B; volta para A
  g = ativarAba(g, "a", t0 + 900_000);
  let tp = tempos(g, t0 + 900_000);
  assert.equal(tp.porAba.a, 600_000);
  assert.equal(tp.porAba.b, 300_000);
  assert.equal(tp.total, 900_000);
  // guarda e lê de volta (como ao recarregar a página)
  const lido = grupoDoTexto(grupoParaTexto(g, t0 + 960_000));
  const la = lido.abas.find((s) => s.id === "a");
  assert.equal(lido.ativa, "a");
  assert.equal(la.encontro.paradaId, sa.missao.paradas[0].id, "a parada aberta continua aberta");
  assert.deepEqual([...la.mapa.nevoas.vila], [...sa.mapa.nevoas.vila], "a névoa aberta continua aberta");
  assert.equal(la.tempoAtivoMs, 660_000, "o trecho que corria entrou no relógio");
  assert.deepEqual(lido.abas.find((s) => s.id === "b").missao, b.missao);
  assert.deepEqual(grupoDoTexto("{estragado"), criarGrupo());
  tp = tempos(lido, t0 + 960_000);
  assert.equal(tp.porAba.b, 300_000);
});

test("abas: tirarAba (Encerrar) tira a aba ainda em jogo, a da frente passa para a outra; fecharAba continua só para a terminada e salva", () => {
  const t0 = Date.UTC(2026, 11, 22, 9);
  let g = criarGrupo();
  g = adicionarAba(g, criarSessao({ id: "a", praticante, treino: treinoDe(6), semente: 11 }), t0);
  g = atualizarAba(g, confirmarDado(abaAtiva(g), t0));
  g = adicionarAba(g, criarSessao({ id: "b", praticante: { id: "p2", nome: "Téo", personagem: "unicornio-azul" }, treino: treinoDe(6), semente: 22 }), t0 + 1000);
  g = atualizarAba(g, confirmarDado(abaAtiva(g), t0 + 1000));
  assert.equal(g.ativa, "b");
  assert.equal(fecharAba(g, "b", t0 + 2000), g, "em jogo: fecharAba não fecha");
  const sem = tirarAba(g, "b", t0 + 2000);
  assert.deepEqual(sem.abas.map((s) => s.id), ["a"]);
  assert.equal(sem.ativa, "a", "a outra vai para a frente");
  assert.equal(tirarAba(sem, "nao-existe", t0), sem, "id que não está: nada muda");
  const vazio = tirarAba(sem, "a", t0 + 3000);
  assert.deepEqual([vazio.abas, vazio.ativa, vazio.inicio], [[], null, null]);
});

test("arquivos: nomes estranhos ficam de fora, obrigatórios que faltam aparecem, cenários originais não são baixados", () => {
  assert.equal(nomeDeArquivoValido("vila_ia.webp"), true);
  assert.equal(nomeDeArquivoValido("../segredo.png"), false);
  assert.equal(nomeDeArquivoValido("Vila.PNG"), false);
  assert.equal(nomeDeArquivoValido("musica.wav"), false);
  const plano = planoDeCarga([
    { nome: "vila_ia.webp", tamanho: 10 }, { nome: "vila.png", tamanho: 99 }, { nome: "uni.png", tamanho: 5 },
    { nome: "../x.png", tamanho: 1 }, { nome: "zoom_gelo_1.jpg", tamanho: 3 },
  ]);
  assert.deepEqual(plano.baixar.map((a) => a.nome), ["uni.png", "vila_ia.webp", "zoom_gelo_1.jpg"]);
  assert.deepEqual(plano.faltamObrigatorios, ["gelo_ia.webp", "floresta_ia.webp", "deserto_ia.webp", "pantano_ia.webp"]);
  assert.equal(plano.totalBytes, 18);
});

test("as regras do jogo não tocam o navegador", () => {
  const armadilha = armarNavegador();
  try {
    let s = confirmarDado(criarSessao({ id: "x", praticante, treino: treinoDe(3), semente: 3 }), 0);
    for (const p of s.missao.paradas) s = fazerParada(s, p, 10);
    s = concluirSessao(s, 20);
    let g = adicionarAba(criarGrupo(), s, 0);
    g = grupoDoTexto(grupoParaTexto(g, 30));
    calcularPlacar(abaAtiva(g));
    planoDeCarga([]);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
