// F9(b) (segundo lote regras-ricardo-lgpd): anotação de exercício (terra-exercicios-notas) conta como referência que
// bloqueia «Excluir de vez» do exercício. A chave da anotação é aluno|prescrição|treino|bloco|posição do exercício;
// a posição aponta para o exercício do catálogo pelo catalogExerciseId do treino (ou é o próprio id, em treinos antigos).
import test from "node:test";
import assert from "node:assert/strict";
import { permanentlyDeleteExercicio, referenciasExercicioGuardadas } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";
import { notaExercicioKey } from "../src/funcionalidades/exercicios/notas-exercicio.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const ROTULO = "Anotações de exercício dos alunos";
const chave = (slot) => notaExercicioKey({ practitionerId: "practitioner-ana", prescriptionId: "p1", workoutId: "w1", blockId: "b1", exerciseSlotId: slot });

test("anotação de treino antigo (a posição é o próprio id do catálogo) bloqueia a exclusão, mesmo sem o treino guardado", () => {
  const storage = memoryStorage({ "terra-exercicios-notas": JSON.stringify({ [chave("catalog-exercise-x")]: "joelho dói no fim" }) });
  const refs = referenciasExercicioGuardadas(storage, "catalog-exercise-x");
  assert.deepEqual(refs, [ROTULO]);
  const r = permanentlyDeleteExercicio([{ exercise: { id: "catalog-exercise-x" } }], "catalog-exercise-x", "excluir", refs);
  assert.equal(r.applied, false);
  assert.equal(r.reason, "in-use");
});

test("posição resolvida por um treino guardado: a anotação conta junto com o treino", () => {
  const storage = memoryStorage({
    "terra-exercicios-notas": JSON.stringify({ [chave("exercise-slot-1")]: "usar elástico" }),
    "terra-biblioteca-treinos": JSON.stringify([{ id: "w1", blocks: [{ id: "b1", exercises: [{ id: "exercise-slot-1", catalogExerciseId: "catalog-exercise-x" }] }] }]),
  });
  assert.deepEqual(referenciasExercicioGuardadas(storage, "catalog-exercise-x"), ["Biblioteca de Treinos", ROTULO]);
});

test("anotação de outro exercício, ou id parecido, não bloqueia", () => {
  const storage = memoryStorage({ "terra-exercicios-notas": JSON.stringify({ [chave("catalog-exercise-x10")]: "outra", [chave("exercise-slot-9")]: "sem treino" }) });
  assert.deepEqual(referenciasExercicioGuardadas(storage, "catalog-exercise-x"), []);
  assert.deepEqual(referenciasExercicioGuardadas(memoryStorage({ "terra-exercicios-notas": "{estragado" }), "catalog-exercise-x"), []);
});
