// F6 (segundo lote regras-ricardo-lgpd): salvar treino com duplo clique.
// O salvamento é síncrono: o segundo clique chega com o rascunho ANTIGO (a tela ainda não redesenhou), sem id,
// e criaria um segundo treino igual. Soltar a trava no finally não adianta (já soltou quando o 2º clique chega).
// A trava fica presa ao rascunho salvo: o mesmo rascunho não é salvo duas vezes; um rascunho novo (depois de
// redesenhar) passa; uma falha solta a trava para nova tentativa.
import test from "node:test";
import assert from "node:assert/strict";
import { criarTravaPorRascunho } from "../src/compartilhado/ui/trava-por-rascunho.mjs";
import { saveTreinoToStorage } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const rascunho = () => ({ id: "", name: "Treino A", tier: "beginner", blocks: [{ id: "b1", name: "Bloco", rounds: 1, exercises: [{ id: "e1", name: "Agachamento", repetitions: "10" }] }] });

test("duplo clique com o mesmo rascunho grava um treino só", () => {
  const storage = memoryStorage({});
  const trava = criarTravaPorRascunho();
  let biblioteca = [];
  let n = 0;
  const draft = rascunho();
  const salvar = (d) => {
    if (!trava.pegar(d)) return "ignorado";
    try {
      const r = saveTreinoToStorage(storage, d, () => `workout-${++n}`, biblioteca, { role: "guild-master", id: "guild-master" });
      biblioteca = r.library;
      return r.workout;
    } catch (erro) { trava.soltar(); throw erro; }
  };
  const primeiro = salvar(draft);
  const segundo = salvar(draft); // o 2º clique ainda vê o rascunho antigo
  assert.equal(segundo, "ignorado");
  assert.equal(biblioteca.length, 1, "um treino só na biblioteca");
  // depois de redesenhar, o rascunho é o treino salvo (objeto novo): pode salvar de novo (edição)
  assert.notEqual(salvar({ ...primeiro, name: "Treino A2" }), "ignorado");
  assert.equal(biblioteca.length, 1, "editar não cria outro");
});

test("falha solta a trava e o mesmo rascunho pode tentar de novo", () => {
  const trava = criarTravaPorRascunho();
  const draft = rascunho();
  assert.equal(trava.pegar(draft), true);
  trava.soltar();
  assert.equal(trava.pegar(draft), true, "depois de falhar, a nova tentativa passa");
  assert.equal(trava.pegar(draft), false, "e um clique duplo em seguida não");
});
