// Prova (não entra na suíte): a sequência dos logs de 30/12, 01:19 a 01:23, no motor da nuvem, com a nuvem falsa.
// 01:19 conclusão sobe (POST do histórico); depois o histórico DESTE navegador é regravado sem ela (o que o eco entre
// abas faz quando uma aba regrava um estado lido antes da conclusão); 01:23 uma abertura de página envia plano,
// frequência e histórico juntos e a nuvem marca a conclusão como apagada (deleted_at), sem exclusão pelo usuário.
// Rodar: node --test docs/verificacao-treino-some/sequencia-0119-0123.test.mjs (pela cópia de trabalho).
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, historicoRow, HISTORICO_KEY } from "../../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "../../tests/helpers/fake-cloud.mjs";

const semTimers = { set: () => 0, clear: () => {} };
const ALUNO = "practitioner-demo-1";
const registro = (id, hora) => ({ id, date: "2026-12-30", completedAt: `2026-12-30T${hora}.000Z`, workoutId: "w1", workoutName: "Treino demonstração", letter: "A", studentId: ALUNO, studentName: "Demo" });

test("abertura de página não marca como apagado um registro que só sumiu deste computador", async () => {
  const antigo = registro("h-antigo", "00:10:00");
  const cloud = fakeCloud({ docs: { "terra-alunos": [{ id: ALUNO, name: "Demo" }], "terra-planos-ciclo": { [ALUNO]: { completed: [] } } }, history: [historicoRow("Demo", antigo, new Map())] });
  const storage = memoryStorage();
  // 1ª abertura: carrega a nuvem
  const aba1 = createCloudSync({ storage, remote: cloud.remote, timers: semTimers });
  assert.equal((await aba1.hydrate()).status, "ok");
  const estadoAntes = storage.getItem(HISTORICO_KEY); // o que uma aba antiga tem na memória/no cache
  // 01:19 conclusão: histórico e plano gravados aqui e enviados
  const novo = registro("h-0119", "01:19:37");
  storage.setItem(HISTORICO_KEY, JSON.stringify({ [ALUNO]: [antigo, novo] }));
  storage.setItem("terra-planos-ciclo", JSON.stringify({ [ALUNO]: { completed: [{ workoutId: "w1" }] } }));
  aba1.markDirty(HISTORICO_KEY); aba1.markDirty("terra-planos-ciclo");
  await aba1.flush();
  assert.equal(cloud.state.history.get("h-0119")?.deleted_at, null, "a conclusão chegou à nuvem");
  // entre 01:19 e 01:23: o histórico deste navegador é regravado com o estado de antes (sem a conclusão)
  storage.setItem(HISTORICO_KEY, estadoAntes);
  // 01:23 nova abertura de página (outra aba ou recarga): motor novo, mesma base e mesma fila deste navegador
  const aba2 = createCloudSync({ storage, remote: cloud.remote, timers: semTimers });
  await aba2.hydrate();
  await aba2.flush();
  const linha = cloud.state.history.get("h-0119");
  console.log("chamadas à nuvem:", cloud.state.calls.filter((c) => /^(upsert|softDelete|update)/.test(c)).join(" | "));
  assert.equal(linha.deleted_at, null, `a conclusão de 01:19 foi marcada como apagada na nuvem (deleted_at=${linha.deleted_at}) sem exclusão pelo usuário`);
});
