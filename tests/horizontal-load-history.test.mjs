import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { latestCargaScrollTarget, registroCargaIdentity, positionLatestCargaInView, previousExecutionCargas } from "../src/funcionalidades/alunos/clareza-experiencia-aluno.mjs";
import {readAppSource} from "./helpers/app-source.mjs";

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

test("integração filtra somente a execução ativa e preserva snapshots congelados", async () => {
  const page = await readAppSource();
  assert.ok(page.includes("currentExecutionRegistrosCarga.current[currentTreinoSession.executionId]"));
  assert.ok(page.includes("return previousExecutionCargas(history, currentRegistroIds)"));
  assert.ok(page.includes("registroExecutedCarga(historicoCargasExercicios, studentMemoryId, exercicio, value, recordedAt)"));
  assert.ok(page.includes("snapshotBlocosTreino(currentTreino, studentMemoryId, historicoCargasExercicios"));
  assert.equal((page.match(/previousExecutionCargas\(/g)||[]).length,1);
});

test("faixa usa lista filtrada, ordem cronológica, acessibilidade e atualização controlada", async () => {
  const page = await readAppSource();
  assert.ok(page.includes("const chronologicalHistorico = [...history].reverse()"));
  assert.ok(page.includes("const historicoIdentity = chronologicalHistorico.map"));
  assert.ok(page.includes("}, [historicoIdentity])"));
  assert.ok(page.includes('aria-label={`Execuções anteriores de ${exercicioNome}`}'));
  assert.ok(page.includes('className="previous-load" tabIndex={0}'));
  assert.ok(page.includes("execução anterior mais recente"));
  assert.equal(page.includes("loadHistoryScrollRequests"),false);
});

test("Enter, clique, foco, duplicação e persistência permanecem no fluxo canônico", async () => {
  const page = await readAppSource();
  assert.ok(page.includes('<form className="load-input" onSubmit={event => { event.preventDefault(); if(canConfirmCarga) saveCargaExercicio(exercicio,cargaReference,historicoCargasStripId); }}>'));
  assert.ok(page.includes('<button type="submit" disabled={!canConfirmCarga}>'));
  assert.ok(page.includes("cargaSubmissionRef.current=true"));
  assert.ok(page.includes("cargaEditButtons.current[cargaFocusRequest.stripId]?.focus({ preventScroll:true })"));
  assert.ok(page.includes('appStorage.setItem("terra-exercicios-cargas", JSON.stringify(nextHistoricoCargas))'));
});
test("cartões exibem rótulo completo em até duas linhas sem cortar data ou carga", async () => {
  const [page,css] = await Promise.all([
    readAppSource(),
    readFile(new URL("../src/app/globals.css",import.meta.url),"utf8"),
  ]);
  assert.ok(page.includes('"execução anterior mais recente" : "execução anterior"'));
  assert.ok(page.includes('aria-label={`${formattedDate}, ${entry.load}, ${status}`}'));
  assert.match(css,/\.previous-load\{[^}]*flex:0 0 112px[^}]*width:112px[^}]*height:72px[^}]*grid-template-rows:14px 22px 20px[^}]*overflow:hidden/);
  assert.match(css,/\.previous-load small,\.previous-load b\{[^}]*overflow:visible[^}]*text-overflow:clip[^}]*white-space:nowrap/);
  assert.match(css,/\.previous-load em\{[^}]*min-height:20px[^}]*line-height:10px[^}]*text-align:center[^}]*text-overflow:clip[^}]*text-wrap:balance[^}]*white-space:normal/);
  assert.match(css,/\.previous-load:focus-visible\{[^}]*outline:2px solid color-mix\(in srgb,var\(--ember\) 55%,transparent\)/);
  assert.doesNotMatch(css,/\.previous-load em\{[^}]*text-overflow:ellipsis/);
  assert.match(css,/\.load-history-strip\{[^}]*gap:6px[^}]*overflow-x:auto/);
});
