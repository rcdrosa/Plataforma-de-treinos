// F9(d) (segundo lote regras-ricardo-lgpd): renomear o aluno atualiza o rótulo (studentName) dos registros de treino
// dele no histórico (que vira practitioner_name na nuvem). Só o rótulo muda: id, datas e conteúdo ficam iguais;
// outros alunos e os dados guardados pelo nome (pendentesPorNome) não mudam.
import test from "node:test";
import assert from "node:assert/strict";
import { renomearAlunoNoHistorico } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { PENDENTES_POR_NOME } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";

const HISTORICO = "terra-historico-treinos";
const aluno = (id, name) => ({ id, name, role: "practitioner", pin: "1234", active: true, quarantined: false });
const reg = (id, studentId, studentName) => ({ id, studentId, studentName, date: "2026-10-01", completedAt: "2026-10-01T10:00:00.000Z", workoutId: "w1", workoutName: "Treino A", letter: "A" });

test("renomear muda só o rótulo dos registros do aluno renomeado", () => {
  const ana = aluno("practitioner-ana", "Ana Paula"), bia = aluno("practitioner-bia", "Bia");
  const pendente = reg("h9", "Ana", "Ana");
  const s = memoryStorage({
    "terra-alunos": JSON.stringify([ana, bia]),
    [HISTORICO]: JSON.stringify({ [ana.id]: [reg("h1", ana.id, "Ana"), reg("h2", ana.id, "Ana")], [bia.id]: [reg("h3", bia.id, "Bia")], [PENDENTES_POR_NOME]: { Ana: [pendente] } }),
  });
  const armadilha = armarNavegador();
  let r;
  try { r = renomearAlunoNoHistorico(s, ana.id, "Ana Paula"); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "regra pura: não toca no navegador");
  assert.equal(r.gravou, true);
  assert.deepEqual(r.registros.map((x) => x.id), ["h1", "h2"]);
  const doc = JSON.parse(s.getItem(HISTORICO));
  assert.deepEqual(doc[ana.id], [reg("h1", ana.id, "Ana Paula"), reg("h2", ana.id, "Ana Paula")]);
  assert.deepEqual(doc[bia.id], [reg("h3", bia.id, "Bia")], "outro aluno igual");
  assert.deepEqual(doc[PENDENTES_POR_NOME], { Ana: [pendente] }, "guardado pelo nome não muda");

  assert.deepEqual(renomearAlunoNoHistorico(s, ana.id, "Ana Paula"), { gravou: false, registros: [] }, "de novo: nada a gravar");
  assert.equal(renomearAlunoNoHistorico(s, ana.id, "   ").gravou, false, "nome vazio não grava");
  assert.equal(renomearAlunoNoHistorico(memoryStorage({}), ana.id, "X").gravou, false, "sem histórico");
});
