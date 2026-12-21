// Planeta Terrinha: a cor do unicórnio na comemoração gira SÓ nos pixels da máscara (motor/cor-mascara.mjs), e o
// quadro do Professor Terrinha em cada momento (motor/professor.mjs). Sem navegador.
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { colorirComMascara, matizDe } from "../src/funcionalidades/kids/motor/cor-mascara.mjs";
import { quadroDoProfessor } from "../src/funcionalidades/kids/motor/professor.mjs";
import { CICLO_TERRINHA } from "../src/funcionalidades/kids/config/temporada-1.mjs";

// 3 pixels: rosa (unicórnio, máscara branca), verde (Terrinha, máscara preta), rosa transparente na máscara
const tira = new Uint8ClampedArray([240, 120, 200, 255, 60, 160, 80, 255, 240, 120, 200, 255]);
const mascara = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 0]);

test("gira o matiz só onde a máscara é branca; o resto fica igual, byte a byte", () => {
  const out = colorirComMascara(tira, mascara, 190);
  const antes = matizDe(240, 120, 200), depois = matizDe(out[0], out[1], out[2]);
  const giro = ((depois - antes) % 360 + 360) % 360;
  assert.ok(Math.abs(giro - 190) <= 2, `o unicórnio girou 190° (girou ${giro.toFixed(1)}°)`);
  assert.equal(out[3], 255, "alfa do unicórnio intacto");
  assert.deepEqual([...out.slice(4, 8)], [60, 160, 80, 255], "o Terrinha não muda");
  assert.deepEqual([...out.slice(8, 12)], [240, 120, 200, 255], "máscara transparente: não muda");
  assert.deepEqual([...tira.slice(0, 4)], [240, 120, 200, 255], "a tira original não é alterada");
});

test("matiz 0 devolve igual; máscara de outro tamanho é recusada", () => {
  assert.deepEqual([...colorirComMascara(tira, mascara, 0)], [...tira]);
  assert.throws(() => colorirComMascara(tira, mascara.slice(0, 8), 40), /tamanho/);
});

test("Professor: longe faz o ciclo (flexão, polichinelo, barra, água; 2 voltas a 8 quadros/s); perto acena; conversando fala", () => {
  const seq = Array.from({ length: 48 }, (_, i) => quadroDoProfessor(i / 8 + 0.01, 500, 30, false));
  assert.deepEqual([...new Set(seq.map((q) => q.tira))], ["terrinha_flexao", "terrinha_polichinelo", "terrinha_barra", "terrinha_agua"]);
  assert.deepEqual(seq.slice(0, 12).map((q) => q.quadro), [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5], "2 voltas de 6 quadros");
  assert.equal(seq.filter((q) => q.tira === "terrinha_flexao").length, CICLO_TERRINHA.voltas * 6);
  assert.deepEqual(quadroDoProfessor(48 / 8 + 0.01, 500, 30, false), { tira: "terrinha_flexao", quadro: 0 }, "o ciclo recomeça");
  assert.deepEqual(quadroDoProfessor(3, 100, 30, false), { tira: "terrinha_base", quadro: 4 }, "perto: acena");
  assert.deepEqual(quadroDoProfessor(3, 10, 30, true), { tira: "terrinha_base", quadro: 5 }, "conversando: fala");
});

test("as regras não tocam no navegador", () => {
  const armadilha = armarNavegador();
  try { colorirComMascara(tira, mascara, 100); quadroDoProfessor(1, 1, 30, false); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
