// C14 (regra do Ricardo): cada professor edita só os treinos que criou; o professor administrador edita todos.
// O criador fica no próprio treino (campo createdById). Treino antigo, sem o campo, conta como do professor administrador.
import assert from "node:assert/strict";
import test from "node:test";
import { CRIADOR_ADMINISTRADOR, autorDaSessao, criadorDoTreino, podeEditarTreino } from "../src/funcionalidades/treinos/autoria-treino.mjs";
import { BIBLIOTECA_TREINOS_KEY, duplicateModeloTreino, saveTreinoToStorage } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration, RESTORATION_CONFIRMATION_PHRASE } from "../src/funcionalidades/backup/restauracao-backup.mjs";

const memoria = (inicial = {}) => {
  const dados = new Map(Object.entries(inicial));
  return { get length() { return dados.size; }, key: i => [...dados.keys()][i] ?? null, getItem: k => dados.has(k) ? dados.get(k) : null, setItem: (k, v) => dados.set(k, String(v)), removeItem: k => dados.delete(k) };
};
let serial = 0;
const criarId = prefixo => `${prefixo}-${++serial}`;
const rascunho = (extra = {}) => ({ name: "Treino de força", tier: "escudeiro", blocks: [{ name: "Bloco 1", rounds: 3, exercises: [{ name: "Agachamento", repetitions: "10" }] }], ...extra });
const professorAna = autorDaSessao("counselor", "counselor-ana");
const professorBeto = autorDaSessao("counselor", "counselor-beto");
const administrador = autorDaSessao("guild-master", null);

test("treino antigo, sem criador guardado, conta como do professor administrador", () => {
  const antigo = { id: "workout-antigo", name: "Antigo", blocks: [] };
  assert.equal(criadorDoTreino(antigo), CRIADOR_ADMINISTRADOR);
  assert.equal(podeEditarTreino(administrador, antigo), true);
  assert.equal(podeEditarTreino(professorAna, antigo), false);
});

test("professor edita só o que criou; o professor administrador edita todos", () => {
  const daAna = { id: "w1", name: "Da Ana", blocks: [], createdById: "counselor-ana" };
  assert.equal(podeEditarTreino(professorAna, daAna), true);
  assert.equal(podeEditarTreino(professorBeto, daAna), false);
  assert.equal(podeEditarTreino(administrador, daAna), true);
  assert.equal(podeEditarTreino(autorDaSessao("practitioner", "practitioner-x"), daAna), false);
  assert.equal(podeEditarTreino(autorDaSessao("counselor", ""), { ...daAna, createdById: "" }), false);
});

test("treino novo guarda quem criou; editar não troca o criador", () => {
  const storage = memoria();
  const criado = saveTreinoToStorage(storage, rascunho(), criarId, [], professorAna);
  assert.equal(criado.workout.createdById, "counselor-ana");
  const editado = saveTreinoToStorage(storage, { ...criado.workout, name: "Força 2", createdById: "counselor-beto" }, criarId, [], administrador);
  assert.equal(editado.workout.name, "Força 2");
  assert.equal(editado.workout.createdById, "counselor-ana");
  const doAdministrador = saveTreinoToStorage(storage, rascunho({ name: "Do administrador" }), criarId, [], administrador);
  assert.equal(doAdministrador.workout.createdById, CRIADOR_ADMINISTRADOR);
});

test("outro professor não consegue gravar o treino de quem criou (nem o antigo, do administrador)", () => {
  const storage = memoria();
  const criado = saveTreinoToStorage(storage, rascunho(), criarId, [], professorAna);
  const antes = storage.getItem(BIBLIOTECA_TREINOS_KEY);
  assert.throws(() => saveTreinoToStorage(storage, { ...criado.workout, name: "Mexido" }, criarId, [], professorBeto), /workout-edit-forbidden/);
  assert.equal(storage.getItem(BIBLIOTECA_TREINOS_KEY), antes);
  storage.setItem(BIBLIOTECA_TREINOS_KEY, JSON.stringify([{ id: "workout-antigo", name: "Antigo", tier: "escudeiro", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "e", name: "Remada", repetitions: "8" }] }] }]));
  assert.throws(() => saveTreinoToStorage(storage, { id: "workout-antigo", name: "Mexido", tier: "escudeiro", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "e", name: "Remada", repetitions: "8" }] }] }, criarId, [], professorAna), /workout-edit-forbidden/);
});

test("a cópia de um treino passa a ser de quem copiou", () => {
  const biblioteca = [{ id: "w1", name: "Da Ana", tier: "escudeiro", createdById: "counselor-ana", blocks: [{ id: "b", name: "B", rounds: 1, exercises: [{ id: "e", name: "Remada", repetitions: "8" }] }] }];
  const copiaDoBeto = duplicateModeloTreino(biblioteca, "w1", criarId, professorBeto);
  assert.equal(copiaDoBeto.copy.createdById, "counselor-beto");
  assert.equal(podeEditarTreino(professorBeto, copiaDoBeto.copy), true);
  assert.equal(copiaDoBeto.library.find(item => item.id === "w1").createdById, "counselor-ana");
});

test("o criador sobrevive a backup e restauração", async () => {
  const origem = memoria();
  saveTreinoToStorage(origem, rascunho(), criarId, [], professorAna);
  const senha = "senha ficticia segura 42", semBanco = { databases: async () => [] }, relogio = () => new Date("2026-12-17T12:00:00.000Z"), uuid = () => `op-${++serial}`;
  const gerado = await generateEncryptedBackup({ storage: origem, indexedDB: semBanco, password: senha, now: relogio, randomUUID: uuid });
  const arquivo = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };
  const destino = memoria({ [BIBLIOTECA_TREINOS_KEY]: "[]" });
  const preparado = await prepareBackupRestoration({ file: arquivo, password: senha, storage: destino, indexedDB: semBanco, now: relogio, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  const resultado = await executeBackupRestoration(preparado, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage: destino, indexedDB: semBanco, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), now: relogio, randomUUID: uuid, tabs: { assertExclusive: async () => {}, lockPeers: () => {} } });
  assert.equal(resultado.status, "committed");
  const restaurado = JSON.parse(destino.getItem(BIBLIOTECA_TREINOS_KEY));
  assert.equal(restaurado[0].createdById, "counselor-ana");
  assert.equal(podeEditarTreino(professorBeto, restaurado[0]), false);
});
