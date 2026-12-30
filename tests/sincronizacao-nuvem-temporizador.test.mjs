// Item 1.1 (M-20261230-01): o envio agendado depois de cada gravação (debounce) precisa disparar no Chrome.
// No Chrome, `setTimeout` chamado como MÉTODO de um objeto qualquer (timers.set(...), com this = timers) lança
// «Illegal invocation». O Node não faz isso, então o teste troca o setTimeout/clearTimeout globais por versões que
// imitam o Chrome e monta o motor SEM passar `timers` (o padrão do site). Nuvem falsa, sem rede.
import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";

const ALUNOS = "terra-alunos";

function comTemporizadorDoChrome(fn) {
  const setOriginal = globalThis.setTimeout, clearOriginal = globalThis.clearTimeout;
  const exige = (self) => { if (self !== undefined && self !== globalThis) throw new TypeError("Illegal invocation"); };
  globalThis.setTimeout = function setTimeout(callback, ms, ...args) { exige(this); return setOriginal(callback, ms, ...args); };
  globalThis.clearTimeout = function clearTimeout(id) { exige(this); return clearOriginal(id); };
  return Promise.resolve().then(fn).finally(() => { globalThis.setTimeout = setOriginal; globalThis.clearTimeout = clearOriginal; });
}

test("o envio agendado depois de uma gravação dispara (temporizador padrão, com o setTimeout do Chrome)", () => comTemporizadorDoChrome(async () => {
  const cloud = fakeCloud({ docs: { [ALUNOS]: [{ id: "p-ana", name: "Ana" }] } });
  const storage = memoryStorage();
  const estados = [];
  let avisar = null;
  const engine = createCloudSync({
    storage, remote: cloud.remote, debounceMs: 20,
    onChange: (status) => { estados.push(status.state); avisar?.(status); },
  });
  assert.equal((await engine.hydrate()).status, "ok");
  assert.deepEqual(cloud.writes(), [], "a carga não envia nada");

  storage.setItem(ALUNOS, JSON.stringify([{ id: "p-ana", name: "Ana" }, { id: "p-bia", name: "Bia" }]));
  let erroDoAgendamento = null;
  try { engine.markDirty(ALUNOS); } catch (error) { erroDoAgendamento = error; }

  const sincronizado = new Promise((resolve) => { avisar = (status) => { if (status.state === "synced" && cloud.writes().length) resolve(true); }; });
  const limite = new Promise((resolve) => { const id = setTimeoutReal(() => resolve(false), 2000); id.unref?.(); });
  const chegou = await Promise.race([sincronizado, limite]);

  assert.equal(erroDoAgendamento, null, `markDirty não pode lançar: ${erroDoAgendamento?.message}`);
  assert.equal(chegou, true, `o envio agendado não chegou à nuvem (estados: ${estados.join(" → ")})`);
  assert.ok(cloud.writes().length >= 1, "pelo menos 1 escrita na nuvem");
  assert.deepEqual(cloud.state.docs.get(ALUNOS).value.map((p) => p.id), ["p-ana", "p-bia"]);
}));

// guardado antes de qualquer troca, para o limite do próprio teste não depender do setTimeout trocado
const setTimeoutReal = globalThis.setTimeout.bind(globalThis);
