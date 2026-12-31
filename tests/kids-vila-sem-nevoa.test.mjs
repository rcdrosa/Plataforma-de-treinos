// C3 (M-20261230-02): a Vila aparece sem névoa. A lista ajustável fica em config/temporada-1.mjs (CENAS_SEM_NEVOA);
// a regra (nevoa.mjs) diz se a cena tem névoa e se um ponto já aparece (bichinho). O estado da névoa não muda.
import assert from "node:assert/strict";
import test from "node:test";
import { CENAS, CENAS_SEM_NEVOA } from "../src/funcionalidades/kids/config/temporada-1.mjs";
import { cenaTemNevoa, criarNevoa, pontoVisivelNaCena, revelarEmVolta } from "../src/funcionalidades/kids/nevoa.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

test("C3: só a Vila fica sem névoa; os quatro biomas continuam com névoa", () => {
  assert.deepEqual([...CENAS_SEM_NEVOA], ["vila"]);
  const comNevoa = CENAS.map((c) => c.id).filter((id) => cenaTemNevoa(id, CENAS_SEM_NEVOA));
  assert.deepEqual(comNevoa, ["gelo", "floresta", "deserto", "pantano"]);
  assert.equal(cenaTemNevoa("vila"), true, "sem a lista, toda cena tem névoa (como antes)");
});

test("C3: na Vila todo ponto aparece, mesmo com o estado da névoa coberto; nos biomas só o que já foi visto", () => {
  const armadilha = armarNavegador();
  try {
    const nevoa = criarNevoa();
    assert.equal(pontoVisivelNaCena(nevoa, "vila", 60, 880, CENAS_SEM_NEVOA), true);
    assert.equal(pontoVisivelNaCena(nevoa, "gelo", 60, 880, CENAS_SEM_NEVOA), false);
    revelarEmVolta(nevoa, 60, 880, 15);
    assert.equal(pontoVisivelNaCena(nevoa, "gelo", 60, 880, CENAS_SEM_NEVOA), true);
    assert.equal(pontoVisivelNaCena(nevoa, "gelo", 1600, 60, CENAS_SEM_NEVOA), false);
    // o estado não é tocado pela regra
    const antes = Uint8Array.from(criarNevoa());
    const outra = criarNevoa();
    pontoVisivelNaCena(outra, "vila", 10, 10, CENAS_SEM_NEVOA);
    assert.deepEqual(outra, antes);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
});
