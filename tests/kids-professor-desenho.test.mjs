// C4 (M-20261230-02): o Professor Terra no mapa em LOOP (o ciclo de exercícios não para quando a criança chega perto),
// um pouco maior e mais baixo. Ajustes em config/temporada-1.mjs (PROFESSOR_DESENHO); o ponto da conversa não muda.
// Executa a regra do quadro e o desenho num contexto de canvas falso (grava as chamadas).
import assert from "node:assert/strict";
import test from "node:test";
import { CICLO_TERRINHA, PROFESSOR_DESENHO, PROFESSOR_TERRA } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { desenharProfessor } from "../src/funcionalidades/kids/motor/desenhos.mjs";
import { PERTO_PROFESSOR, quadroDoProfessor } from "../src/funcionalidades/kids/motor/professor.mjs";

test("C4: padrão da temporada: loop, 20% maior, 40 px mais baixo; o ponto da conversa continua em 838, 546", () => {
  assert.deepEqual({ ...PROFESSOR_DESENHO }, { cicloSempre: true, escala: 1.2, descerPx: 40 });
  assert.equal(PROFESSOR_TERRA.x, 838);
  assert.equal(PROFESSOR_TERRA.y, 546);
});

test("C4: com cicloSempre, perto da criança (onde antes acenava) o ciclo continua e dá a volta; conversando ainda fala", () => {
  const raio = PROFESSOR_TERRA.raioConversa, perto = raio * PERTO_PROFESSOR - 1; // a criança começa a 74 px dele
  const total = CICLO_TERRINHA.voltas * 6 * CICLO_TERRINHA.exercicios.length;
  const seq = Array.from({ length: total + 6 }, (_, i) => quadroDoProfessor(i / CICLO_TERRINHA.quadrosPorSegundo + 0.01, perto, raio, false, undefined, { cicloSempre: true }));
  assert.deepEqual([...new Set(seq.map((q) => q.tira))], CICLO_TERRINHA.exercicios.map((e) => `terrinha_${e}`));
  assert.deepEqual(seq.slice(total, total + 6), seq.slice(0, 6), "o ciclo recomeça (loop)");
  assert.equal(seq.some((q) => q.tira === "terrinha_base"), false, "não para para acenar");
  assert.deepEqual(quadroDoProfessor(3, 10, raio, true, undefined, { cicloSempre: true }), { tira: "terrinha_base", quadro: 5 });
  // sem a opção, como antes: perto acena
  assert.deepEqual(quadroDoProfessor(3, perto, raio, false), { tira: "terrinha_base", quadro: 4 });
});

/** Canvas 2D falso: guarda a elipse da sombra e o drawImage do quadro. */
function ctxFalso() {
  const chamadas = [];
  const ctx = new Proxy({}, {
    get(_, nome) {
      if (nome === "chamadas") return chamadas;
      return (...args) => { chamadas.push([nome, args]); };
    },
    set() { return true; },
  });
  return ctx;
}

test("C4: o desenho com a tira fica 20% maior e 40 px do cenário mais baixo; sem ajuste, igual ao de antes", () => {
  const tira = { img: { naturalWidth: 6 * 320, naturalHeight: 480 }, quadros: 6, quadro: 2 };
  const sc = 1.5, x = 838 * sc, y = 546 * sc;
  const antes = ctxFalso(); desenharProfessor(antes, x, y, sc, 0, null, tira);
  const depois = ctxFalso(); desenharProfessor(depois, x, y, sc, 0, null, tira, PROFESSOR_DESENHO);
  const imagem = (c) => c.chamadas.find(([n]) => n === "drawImage")[1];
  const sombra = (c) => c.chamadas.find(([n]) => n === "ellipse")[1];
  const [, , , , , dxA, dyA, dwA, dhA] = imagem(antes), [, , , , , dxD, dyD, dwD, dhD] = imagem(depois);
  assert.ok(Math.abs(dhD / dhA - 1.2) < 1e-9, `altura ${dhA} -> ${dhD}`);
  assert.ok(Math.abs(dwD / dwA - 1.2) < 1e-9);
  assert.ok(Math.abs((dyD + dhD) - (dyA + dhA) - 40 * sc) < 1e-6, "os pés descem 40 px do cenário");
  assert.ok(Math.abs((dxD + dwD / 2) - (dxA + dwA / 2)) < 1e-6, "continua centrado no mesmo x");
  assert.ok(Math.abs(sombra(depois)[1] - sombra(antes)[1] - 40 * sc) < 1e-6, "a sombra desce junto");
  assert.ok(Math.abs(sombra(depois)[2] / sombra(antes)[2] - 1.2) < 1e-9, "a sombra cresce junto");
});
