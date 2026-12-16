// C4 (regra do Ricardo): o professor ganha a aba Acompanhamento, só com os alunos vinculados a ele;
// o professor administrador vê todos e pode prescrever para qualquer aluno ativo.
import test from "node:test";
import assert from "node:assert/strict";
import { allowedAbaTreinador, can, safeAbaTreinador } from "../src/app/controle-acesso.mjs";
import { escopoAcompanhamento } from "../src/funcionalidades/acompanhamento/escopo-acompanhamento.mjs";
import { createPerfilTreinador, prescriptionPractitioners } from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const make = (id, ids = []) => createPerfilTreinador({ name: id, practitionerIds: ids }, () => id, "guild-master");
const alunos = [
  { id: "ana", name: "Ana", active: true, quarantined: false },
  { id: "bia", name: "Bia", active: true, quarantined: false },
  { id: "caio", name: "Caio", active: true, quarantined: false },
  { id: "duda", name: "Duda", active: false, quarantined: true }, // arquivada (C11)
];
const registros = [
  { id: "r1", studentId: "ana" }, { id: "r2", studentId: "bia" }, { id: "r3", studentId: "caio" }, { id: "r4", studentId: "duda" },
];
const professores = [make("rui", ["ana", "duda"]), make("lia", ["bia"])];

test("o professor abre a aba Acompanhamento; o aluno não", () => {
  assert.equal(can("counselor", "tracking:view"), true);
  assert.equal(allowedAbaTreinador("counselor", "tracking"), true);
  assert.equal(safeAbaTreinador("counselor", "tracking"), "tracking");
  assert.equal(allowedAbaTreinador("practitioner", "tracking"), false);
});

test("o professor vê só os alunos vinculados a ele (e os registros deles); arquivado fica de fora", () => {
  const armadilha = armarNavegador();
  let rui, lia, semAlunos;
  try {
    rui = escopoAcompanhamento({ role: "counselor", perfilId: "rui", alunos, treinadores: professores, registros });
    lia = escopoAcompanhamento({ role: "counselor", perfilId: "lia", alunos, treinadores: professores, registros });
    semAlunos = escopoAcompanhamento({ role: "counselor", perfilId: "ninguem", alunos, treinadores: professores, registros });
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, []);
  assert.deepEqual(rui.alunos.map((item) => item.id), ["ana"]);
  assert.deepEqual(rui.registros.map((item) => item.id), ["r1"]);
  assert.deepEqual(lia.alunos.map((item) => item.id), ["bia"]);
  assert.deepEqual(lia.registros.map((item) => item.id), ["r2"]);
  assert.deepEqual(semAlunos, { alunos: [], registros: [] });
});

test("o professor administrador vê todos os alunos ativos; aluno e papel desconhecido não veem nada", () => {
  const mestre = escopoAcompanhamento({ role: "guild-master", perfilId: "guild-master", alunos, treinadores: professores, registros });
  assert.deepEqual(mestre.alunos.map((item) => item.id), ["ana", "bia", "caio"]);
  assert.deepEqual(mestre.registros.map((item) => item.id), ["r1", "r2", "r3"]);
  for (const role of ["practitioner", "x", undefined, "constructor"]) {
    assert.deepEqual(escopoAcompanhamento({ role, perfilId: "rui", alunos, treinadores: professores, registros }), { alunos: [], registros: [] });
  }
});

test("o professor administrador prescreve para qualquer aluno ativo, com ou sem professor", () => {
  assert.deepEqual(prescriptionPractitioners(alunos, "guild-master", "guild-master", professores).map((item) => item.id), ["ana", "bia", "caio"]);
  // o professor continua só com os dele
  assert.deepEqual(prescriptionPractitioners(alunos, "counselor", "rui", professores).map((item) => item.id), ["ana"]);
  assert.deepEqual(prescriptionPractitioners(alunos, "counselor", "lia", professores).map((item) => item.id), ["bia"]);
});
