// C13 (regras do Ricardo): professor arquivado guarda a lista de alunos dele; ao restaurar, voltam os que
// ainda estiverem sem outro professor.
import test from "node:test";
import assert from "node:assert/strict";
import {
  activeTreinadoresForAluno,
  alunosGuardadosDoProfessor,
  createPerfilTreinador,
  normalizePerfisTreinador,
  prescriptionPractitioners,
  restoreTreinador,
  treinadorQuarentena,
  updatePerfilTreinador,
} from "../src/funcionalidades/treinadores/perfis-treinador.mjs";

const make = (id, ids = []) => createPerfilTreinador({ name: id, practitionerIds: ids }, () => id, "guild-master");
const alunos = ["ana", "bia", "caio"].map((id) => ({ id, name: id, active: true, quarantined: false }));

test("arquivar o professor guarda os alunos dele; os alunos ficam livres enquanto ele está arquivado", () => {
  const arquivado = treinadorQuarentena([make("rui", ["ana", "bia"])], "rui", "guild-master", "2026-12-17T00:00:00.000Z");
  assert.deepEqual(arquivado[0].practitionerIds, [], "sem vínculo ativo enquanto arquivado");
  assert.deepEqual(alunosGuardadosDoProfessor(arquivado[0]), ["ana", "bia"]);
  assert.deepEqual(normalizePerfisTreinador(arquivado), arquivado, "a lista guardada sobrevive à normalização (abertura, nuvem, backup)");
  assert.deepEqual(prescriptionPractitioners(alunos, "guild-master", "guild-master", arquivado).map((item) => item.id), ["ana", "bia", "caio"]);
});

test("restaurar devolve só os alunos que ainda estão sem outro professor", () => {
  let lista = treinadorQuarentena([make("rui", ["ana", "bia"]), make("lia")], "rui", "guild-master", "2026-12-17T00:00:00.000Z");
  lista = updatePerfilTreinador(lista, "lia", { practitionerIds: ["bia"] }, "guild-master"); // bia foi para a Lia
  const restaurada = restoreTreinador(lista, "rui", "guild-master", alunos);
  const rui = restaurada.find((item) => item.id === "rui");
  assert.equal(rui.active, true);
  assert.equal(rui.quarantined, false);
  assert.deepEqual(rui.practitionerIds, ["ana"], "ana volta; bia continua com a Lia");
  assert.deepEqual(alunosGuardadosDoProfessor(rui), [], "a lista guardada é usada uma vez só");
  assert.deepEqual(activeTreinadoresForAluno(restaurada, "bia").map((item) => item.id), ["lia"]);
  assert.deepEqual(restoreTreinador(lista, "rui", "counselor", alunos), lista, "só o professor administrador restaura");
});

test("outro professor também arquivado não segura o aluno; aluno excluído de vez ou inexistente não volta", () => {
  let lista = treinadorQuarentena([make("rui", ["ana", "bia", "caio"]), make("lia", ["dani"])], "rui", "guild-master", "2026-12-17T00:00:00.000Z");
  lista = updatePerfilTreinador(lista, "lia", { practitionerIds: ["bia"] }, "guild-master");
  lista = treinadorQuarentena(lista, "lia", "guild-master", "2026-12-18T00:00:00.000Z");
  const comExcluido = alunos.map((item) => (item.id === "caio" ? { ...item, name: "Aluno removido 001", active: false, quarantined: true, removedNumber: 1 } : item));
  const restaurada = restoreTreinador(lista, "rui", "guild-master", comExcluido);
  assert.deepEqual(restaurada.find((item) => item.id === "rui").practitionerIds, ["ana", "bia"], "bia volta: a Lia está arquivada; caio foi excluído de vez");
  assert.deepEqual(alunosGuardadosDoProfessor(restaurada.find((item) => item.id === "lia")), ["bia"], "a Lia continua guardando a bia");
});
