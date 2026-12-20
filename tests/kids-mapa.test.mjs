// Jogo Kids, mapa: máscaras de caminho, lugares das paradas alcançáveis, movimento com colisão, saídas pela borda,
// névoa e névoa gentil (80%). Regras puras, sem navegador.
import assert from "node:assert/strict";
import test from "node:test";
import { BIOMAS, INICIO, LUGARES_PARADA, PROFESSOR_TERRA, SAIDAS } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { mascarasDaCena } from "../src/funcionalidades/kids/mapa.mjs";
import { andavel, pontoAndavelProximo, pontoNaRegiao, regiaoAlcancavel } from "../src/funcionalidades/kids/mascara.mjs";
import { conferirTravessia, direcaoDoMovimento, passoMovimento, saidaAtingida, vetorDasTeclas } from "../src/funcionalidades/kids/movimento.mjs";
import {
  aplicarNevoaGentil, celulaDoPonto, criarNevoa, estruturasDaCena, NEVOA_COLUNAS, NEVOA_LINHAS, nevoaDoTexto, nevoaParaTexto, revelarEmVolta,
} from "../src/funcionalidades/kids/nevoa.mjs";

const chegadaNoBioma = (bioma) => SAIDAS.vila.find((s) => s.to === bioma);

test("máscaras: as 5 cenas têm 1672 x 941 e caminho", async () => {
  for (const cena of ["vila", ...BIOMAS]) {
    const { andar } = await mascarasDaCena(cena);
    assert.equal(andar.largura, 1672); assert.equal(andar.altura, 941);
    assert.ok(andar.dados.reduce((s, v) => s + v, 0) > 100000, `${cena} tem caminho`);
  }
});

test("lugares das paradas: 6 por bioma, sobre o caminho e alcançáveis a partir da entrada do bioma", async () => {
  for (const bioma of BIOMAS) {
    const lugares = LUGARES_PARADA[bioma];
    assert.equal(lugares.length, 6, bioma);
    assert.equal(new Set(lugares.map((l) => l.n)).size, 6, `${bioma}: números diferentes`);
    const { andar } = await mascarasDaCena(bioma);
    const chegada = chegadaNoBioma(bioma);
    const [ex, ey] = pontoAndavelProximo(andar, chegada.ex, chegada.ey, 60);
    const regiao = regiaoAlcancavel(andar, ex, ey);
    for (const l of lugares) {
      assert.ok(andavel(andar, l.x, l.y), `${bioma} ${l.n} (${l.x},${l.y}) sobre o caminho`);
      assert.ok(pontoNaRegiao(andar, regiao, l.x, l.y), `${bioma} ${l.n} alcançável a partir da entrada`);
    }
  }
  assert.equal(LUGARES_PARADA.floresta.find((l) => l.n === 1).nome, "clareira das ruínas");
});

test("Professor Terra e o começo ficam na Vila, sobre o caminho e alcançáveis um do outro", async () => {
  const { andar } = await mascarasDaCena("vila");
  assert.ok(andavel(andar, INICIO.x, INICIO.y));
  assert.ok(andavel(andar, PROFESSOR_TERRA.x, PROFESSOR_TERRA.y));
  assert.ok(pontoNaRegiao(andar, regiaoAlcancavel(andar, INICIO.x, INICIO.y), PROFESSOR_TERRA.x, PROFESSOR_TERRA.y));
});

test("saídas: cada chegada tem caminho por perto, e da Vila se chega a todas as saídas", async () => {
  for (const [cena, saidas] of Object.entries(SAIDAS)) {
    for (const s of saidas) {
      const { andar } = await mascarasDaCena(s.to);
      assert.ok(pontoAndavelProximo(andar, s.ex, s.ey, 60), `chegada em ${s.to} vindo de ${cena}`);
    }
  }
  const { andar } = await mascarasDaCena("vila");
  const regiao = regiaoAlcancavel(andar, INICIO.x, INICIO.y);
  const borda = { N: (s) => [s.c, 26], S: (s) => [s.c, 936], E: (s) => [1662, s.c], W: (s) => [10, s.c] };
  for (const s of SAIDAS.vila) {
    const [x, y] = borda[s.s](s);
    const perto = pontoAndavelProximo(andar, x, y, 30);
    assert.ok(perto && pontoNaRegiao(andar, regiao, perto[0], perto[1], 4), `saída ${s.s} da Vila alcançável`);
  }
});

test("movimento: anda no caminho, desliza na parede, não atravessa fora do caminho", () => {
  // máscara 100 x 100 com um corredor horizontal (y de 40 a 60) e um vertical (x de 40 a 60)
  const largura = 1672, altura = 941, dados = new Uint8Array(largura * altura);
  for (let y = 40; y <= 60; y += 1) for (let x = 0; x < 200; x += 1) dados[y * largura + x] = 1;
  for (let y = 0; y < 200; y += 1) for (let x = 40; x <= 60; x += 1) dados[y * largura + x] = 1;
  const m = { largura, altura, dados };
  const p = passoMovimento({ x: 30, y: 50 }, { dx: 1, dy: 0 }, 0.1, 70, m);
  assert.equal(Math.round(p.x), 37); assert.equal(p.y, 50); assert.equal(p.moveu, true); assert.equal(p.direcao, 2);
  const bloqueado = passoMovimento({ x: 30, y: 58 }, { dx: 0, dy: 1 }, 0.1, 70, m);
  assert.equal(bloqueado.moveu, false, "parede embaixo");
  const desliza = passoMovimento({ x: 30, y: 58 }, { dx: 0.7071, dy: 0.7071 }, 0.1, 70, m);
  assert.ok(desliza.x > 30 && desliza.y === 58, "diagonal contra a parede desliza no eixo livre");
  assert.equal(direcaoDoMovimento(-1, -1), 7); assert.equal(direcaoDoMovimento(0, 1), 0); assert.equal(direcaoDoMovimento(0, 0, 5), 5);
  assert.deepEqual(vetorDasTeclas(new Set(["w"])), { dx: 0, dy: -1 });
  const diag = vetorDasTeclas(new Set(["arrowright", "s"]));
  assert.ok(Math.abs(Math.hypot(diag.dx, diag.dy) - 1) < 0.001);
});

test("saídas pela borda: atravessa só na passagem; depois de chegar, a borda só rearma longe dela", () => {
  assert.equal(saidaAtingida(SAIDAS.vila, 837, 20)?.to, "gelo");
  assert.equal(saidaAtingida(SAIDAS.vila, 300, 20), null, "borda sem passagem");
  assert.equal(saidaAtingida(SAIDAS.vila, 5, 462)?.to, "pantano");
  let t = conferirTravessia({ armado: false, saidas: SAIDAS.gelo, x: 826, y: 935 });
  assert.equal(t.saida, null); assert.equal(t.armado, false, "acabou de chegar: não volta na hora");
  t = conferirTravessia({ armado: false, saidas: SAIDAS.gelo, x: 826, y: 800 });
  assert.equal(t.armado, true);
  t = conferirTravessia({ armado: true, saidas: SAIDAS.gelo, x: 826, y: 935 });
  assert.equal(t.saida?.to, "vila");
});

test("névoa: abre em volta do personagem e o que abriu fica aberto; guarda e lê de volta", () => {
  const n = criarNevoa();
  assert.equal(revelarEmVolta(n, 836, 620, 15), true);
  const [i, j] = celulaDoPonto(836, 620);
  assert.equal(n[j * NEVOA_COLUNAS + i], 255);
  assert.equal(n[0], 0, "longe continua coberto");
  assert.equal(revelarEmVolta(n, 836, 620, 15), false, "nada novo");
  const copia = nevoaDoTexto(nevoaParaTexto(n));
  assert.deepEqual([...copia], [...n]);
  assert.equal(nevoaDoTexto("lixo!!").every((v) => v === 0), true, "texto estragado: névoa nova, sem erro");
});

test("névoa gentil: com 80% da estrutura vista ela abre inteira; com menos, não; caminho nunca abre", () => {
  // cena sintética: tudo é caminho, menos um bloco de 10 x 10 células (a estrutura)
  const largura = 1672, altura = 941, dados = new Uint8Array(largura * altura).fill(1);
  const cel = (i, j) => [Math.floor(i * largura / NEVOA_COLUNAS), Math.floor(j * altura / NEVOA_LINHAS)];
  const [x0, y0] = cel(50, 50), [x1, y1] = cel(60, 60);
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) dados[y * largura + x] = 0;
  const { caminho, estruturas } = estruturasDaCena({ largura, altura, dados });
  const bloco = estruturas.find((e) => e.celulas.length === 100);
  assert.ok(bloco, "a estrutura de 10 x 10 foi achada");
  const n = criarNevoa();
  [...bloco.celulas].slice(0, 79).forEach((k) => { n[k] = 255; });
  assert.equal(aplicarNevoaGentil(n, [bloco]), 0, "79%: continua");
  n[bloco.celulas[79]] = 255;
  assert.equal(aplicarNevoaGentil(n, [bloco]), 1, "80%: abre");
  assert.ok([...bloco.celulas].every((k) => n[k] === 255));
  let caminhoAberto = 0; for (let k = 0; k < n.length; k += 1) if (caminho[k] && n[k]) caminhoAberto += 1;
  assert.equal(caminhoAberto, 0, "nenhuma célula de caminho foi aberta pela névoa gentil");

  const m = criarNevoa();
  [...bloco.volta].slice(0, Math.ceil(bloco.volta.length * 0.8)).forEach((k) => { m[k] = 255; });
  assert.equal(aplicarNevoaGentil(m, [bloco]), 1, "80% do caminho em volta visto: abre");
  assert.equal(NEVOA_LINHAS, 118);
});
