// "Apagar sem deixar registro" (item 2.2): só vale para aluno que nunca concluiu treino; remove o aluno e tudo que é dele,
// por id, sem criar "Aluno removido"; aluno com histórico não pode (a regra do Ricardo de "Excluir de vez" continua).
import test from "node:test";
import assert from "node:assert/strict";
import { memoryStorage } from "./helpers/fake-cloud.mjs";
import { FRASE_APAGAR_SEM_REGISTRO, alunoSemTreinoConcluido, apagarAlunoSemRegistro } from "../src/funcionalidades/alunos/apagar-aluno-sem-registro.mjs";
import { excluirAlunoDeVezGuardado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";

const perfil = (id, name, extra = {}) => ({ id, name, role: "practitioner", className: "Forjador", level: 1, initials: "XX", color: "ember", pin: "0000", active: true, quarantined: false, avatarVariant: "a", xpBalance: 0, xpTotal: 0, ...extra });
const ERRO = perfil("p-erro", "Cadastrado Por Engano");
const REAL = perfil("p-real", "Aluno Real");
const OUTRO = perfil("p-outro", "Outro Aluno");

function base() {
  return memoryStorage({
    "terra-alunos": JSON.stringify([ERRO, REAL, OUTRO]),
    "terra-treinadores-v1": JSON.stringify([{ id: "t1", name: "Treinador", role: "counselor", practitionerIds: ["p-erro", "p-real"], practitionerIdsArquivados: ["p-erro"], active: true, quarantined: false }]),
    "terra-planos-ciclo": JSON.stringify({ "p-erro": { totalCycles: 2, workoutIds: ["w1"], completed: [], assignedAt: "2026-12-01" }, "p-real": { totalCycles: 2, workoutIds: ["w1"], completed: [{ workout: "A", date: "2026-12-02" }], assignedAt: "2026-12-01" } }),
    "terra-registro-frequencia": JSON.stringify({ "p-real": ["2026-12-02"] }),
    "terra-historico-treinos": JSON.stringify({ "p-real": [{ id: "h1", studentId: "p-real", studentName: "Aluno Real", date: "2026-12-02", workoutId: "w1" }] }),
    "terra-exercicios-cargas": JSON.stringify({ "p-erro": { "ex-1": [{ load: "10 kg" }] }, "p-real": { "ex-1": [{ load: "20 kg" }] } }),
    "terra-exercicios-substituicoes": JSON.stringify({ "p-erro": [{ a: 1 }], "p-real": [{ b: 2 }] }),
    "terra-exercicios-notas": JSON.stringify({ [`${encodeURIComponent("p-erro")}|x|y|z|k`]: "nota do erro", [`${encodeURIComponent("p-real")}|x|y|z|k`]: "nota real" }),
    "terra-conquistas-inventario-v1": JSON.stringify({ schemaVersion: 1, inventories: [{ practitionerId: "p-erro" }, { practitionerId: "p-real" }] }),
    "terra-conquistas-ativacoes-v1": JSON.stringify({ schemaVersion: 1, activations: [{ practitionerId: "p-erro" }, { practitionerId: "p-real" }] }),
    "terra-xp-recompensas-v1": JSON.stringify({ schemaVersion: 1, profiles: [{ practitionerId: "p-erro" }, { practitionerId: "p-real" }] }),
    "terra-conquistas-notificacoes-v1": JSON.stringify({ schemaVersion: 1, profiles: [{ practitionerId: "p-erro" }] }),
  });
}
const ler = (s, chave) => JSON.parse(s.getItem(chave));

test("aluno SEM treino concluído é apagado por inteiro, sem 'Aluno removido', e ninguém mais muda", () => {
  const s = base();
  assert.deepEqual(alunoSemTreinoConcluido(s, "p-erro"), { pode: true });
  const r = apagarAlunoSemRegistro(s, "p-erro", FRASE_APAGAR_SEM_REGISTRO);
  assert.deepEqual(r, { aplicado: true });
  assert.deepEqual(ler(s, "terra-alunos").map((a) => a.id), ["p-real", "p-outro"], "sai da lista e NÃO fica registro anônimo");
  assert.equal(s.getItem("terra-alunos").includes("Aluno removido"), false);
  assert.equal(s.getItem("terra-alunos").includes("Cadastrado Por Engano"), false);
  assert.deepEqual(Object.keys(ler(s, "terra-planos-ciclo")), ["p-real"]);
  assert.deepEqual(Object.keys(ler(s, "terra-exercicios-cargas")), ["p-real"]);
  assert.deepEqual(Object.keys(ler(s, "terra-exercicios-substituicoes")), ["p-real"]);
  assert.deepEqual(Object.keys(ler(s, "terra-exercicios-notas")), [`${encodeURIComponent("p-real")}|x|y|z|k`]);
  assert.deepEqual(ler(s, "terra-conquistas-inventario-v1").inventories.map((i) => i.practitionerId), ["p-real"]);
  assert.deepEqual(ler(s, "terra-conquistas-ativacoes-v1").activations.map((i) => i.practitionerId), ["p-real"]);
  assert.deepEqual(ler(s, "terra-xp-recompensas-v1").profiles.map((i) => i.practitionerId), ["p-real"]);
  assert.deepEqual(ler(s, "terra-conquistas-notificacoes-v1").profiles, []);
  const t = ler(s, "terra-treinadores-v1")[0];
  assert.deepEqual(t.practitionerIds, ["p-real"]);
  assert.deepEqual(t.practitionerIdsArquivados, []);
  // o aluno real continua inteiro
  assert.equal(ler(s, "terra-historico-treinos")["p-real"].length, 1);
  assert.deepEqual(ler(s, "terra-registro-frequencia"), { "p-real": ["2026-12-02"] });
});

test("aluno COM histórico não pode ser apagado sem registro: nada muda; a regra do Ricardo (Excluir de vez) segue valendo", () => {
  const s = base();
  const antes = JSON.stringify(s.dump());
  assert.deepEqual(alunoSemTreinoConcluido(s, "p-real"), { pode: false, motivo: "tem-historico" });
  assert.deepEqual(apagarAlunoSemRegistro(s, "p-real", FRASE_APAGAR_SEM_REGISTRO), { aplicado: false, motivo: "tem-historico" });
  assert.equal(JSON.stringify(s.dump()), antes, "nenhuma chave foi tocada");
  // Excluir de vez (arquivado) continua só anonimizando, como decidido pelo Ricardo
  const arquivado = base();
  arquivado.setItem("terra-alunos", JSON.stringify([ERRO, { ...REAL, active: false, quarantined: true }, OUTRO]));
  const exclusao = excluirAlunoDeVezGuardado(arquivado, "p-real", "2026-12-22T10:00:00.000Z");
  assert.equal(exclusao.aplicado, true);
  assert.match(ler(arquivado, "terra-alunos").find((a) => a.id === "p-real").name, /^Aluno removido \d{3}$/);
});

test("exige a frase digitada exata; aluno inexistente não faz nada", () => {
  const s = base();
  const antes = JSON.stringify(s.dump());
  for (const frase of ["", "apagar", "APAGAR SEM REGISTRO ", "excluir", undefined]) {
    const r = apagarAlunoSemRegistro(s, "p-erro", frase);
    if (frase === "APAGAR SEM REGISTRO ") assert.equal(r.aplicado, false, "maiúsculas não valem");
    else assert.deepEqual(r, { aplicado: false, motivo: "frase" });
  }
  assert.deepEqual(apagarAlunoSemRegistro(s, "nao-existe", FRASE_APAGAR_SEM_REGISTRO), { aplicado: false, motivo: "nao-encontrado" });
  assert.equal(JSON.stringify(s.dump()), antes);
  assert.equal(apagarAlunoSemRegistro(s, "p-erro", `  ${FRASE_APAGAR_SEM_REGISTRO}  `).aplicado, true, "espaços nas pontas são aceitos");
});

test("repetir depois de parar no meio termina o serviço (a lista de alunos só sai por último)", () => {
  const s = base();
  const original = s.setItem;
  let gravacoes = 0;
  s.setItem = (chave, valor) => { gravacoes += 1; if (chave === "terra-alunos") throw new Error("parou antes de gravar a lista"); original(chave, valor); };
  assert.throws(() => apagarAlunoSemRegistro(s, "p-erro", FRASE_APAGAR_SEM_REGISTRO));
  assert.ok(gravacoes > 1, "os documentos do aluno já tinham saído");
  assert.equal(ler(s, "terra-alunos").some((a) => a.id === "p-erro"), true, "o aluno ainda está na lista");
  s.setItem = original;
  assert.equal(apagarAlunoSemRegistro(s, "p-erro", FRASE_APAGAR_SEM_REGISTRO).aplicado, true);
  assert.equal(ler(s, "terra-alunos").some((a) => a.id === "p-erro"), false);
});
