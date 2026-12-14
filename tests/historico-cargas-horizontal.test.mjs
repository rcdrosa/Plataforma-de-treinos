import assert from "node:assert/strict";
import test from "node:test";
import { latestCargaScrollTarget, registroCargaIdentity, positionLatestCargaInView, previousExecutionCargas } from "../src/funcionalidades/alunos/clareza-experiencia-aluno.mjs";

const entry = (load, recordedAt) => ({ load, date:recordedAt.slice(0,10), recordedAt });

test("somente a carga atual não produz cartão histórico", () => {
  const current = entry("80 kg", "2026-09-23T10:00:00.000Z");
  assert.deepEqual(previousExecutionCargas([current], [registroCargaIdentity(current)]), []);
});

test("carga atual mais uma ou várias anteriores projeta somente as anteriores", () => {
  const current = entry("90 kg", "2026-09-23T10:00:00.000Z");
  const recentPrevious = entry("85 kg", "2026-09-22T10:00:00.000Z");
  const oldPrevious = entry("80 kg", "2026-09-20T10:00:00.000Z");
  assert.deepEqual(previousExecutionCargas([current,recentPrevious], [registroCargaIdentity(current)]), [recentPrevious]);
  assert.deepEqual(previousExecutionCargas([current,recentPrevious,oldPrevious], [registroCargaIdentity(current)]), [recentPrevious,oldPrevious]);
});

test("identidade preserva execuções do mesmo dia e cargas iguais", () => {
  const current = entry("80 kg", "2026-09-23T18:00:00.000Z");
  const sameDay = entry("80 kg", "2026-09-23T08:00:00.000Z");
  const projected = previousExecutionCargas([current,sameDay], [registroCargaIdentity(current)]);
  assert.deepEqual(projected, [sameDay]);
  assert.equal(registroCargaIdentity(current), "recorded:2026-09-23T18:00:00.000Z");
});

test("alterações da carga atual são excluídas por identidade sem remover anteriores legítimas", () => {
  const changed = entry("82 kg", "2026-09-23T10:01:00.000Z");
  const firstCurrent = entry("80 kg", "2026-09-23T10:00:00.000Z");
  const previous = entry("80 kg", "2026-09-22T10:00:00.000Z");
  const ids = [registroCargaIdentity(changed),registroCargaIdentity(firstCurrent)];
  assert.deepEqual(previousExecutionCargas([changed,firstCurrent,previous], ids), [previous]);
});

test("carga corrente passa a anterior quando uma nova execução começa", () => {
  const completedExecutionCarga = entry("80 kg", "2026-09-23T10:00:00.000Z");
  assert.deepEqual(previousExecutionCargas([completedExecutionCarga], []), [completedExecutionCarga]);
});

test("registros legados sem identidade permanecem visíveis e não são filtrados por data ou valor", () => {
  const legacy = { load:"80 kg", date:"2026-09-23" };
  assert.equal(registroCargaIdentity(legacy), null);
  assert.deepEqual(previousExecutionCargas([legacy], ["recorded:2026-09-23T10:00:00.000Z"]), [legacy]);
});

test("sem faixa ou sem transbordamento não produz movimentação", () => {
  assert.equal(latestCargaScrollTarget(null), null);
  const empty = { scrollWidth:0, clientWidth:0, scrollLeft:0 };
  const single = { scrollWidth:96, clientWidth:390, scrollLeft:0 };
  assert.equal(positionLatestCargaInView(empty), false);
  assert.equal(positionLatestCargaInView(single), false);
  assert.deepEqual([empty.scrollLeft,single.scrollLeft],[0,0]);
});

test("vários registros abrem à direita em 390 px e faixas permanecem independentes", () => {
  const first = { scrollWidth:816, clientWidth:390, scrollLeft:0 };
  const second = { scrollWidth:630, clientWidth:390, scrollLeft:17 };
  assert.equal(positionLatestCargaInView(first), true);
  assert.equal(first.scrollLeft,426);
  assert.equal(second.scrollLeft,17);
});
