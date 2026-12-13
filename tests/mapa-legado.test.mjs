import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { BACKUP_STORAGE_CATALOGO } from "../src/funcionalidades/backup/contrato-backup.mjs";
import { createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration, RESTORATION_CONFIRMATION_PHRASE } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { CHAVES_ANTIGAS_PROIBIDAS, CHAVES_SEM_COPIA, MAPA_CHAVES, MARCA_MIGRACAO, chaveAntiga, chaveAntigaConhecida, chaveNova, migrarLegado } from "../src/compartilhado/armazenamento/mapa-legado.mjs";

// Backup de demonstração gerado pelo app ANTIGO (Etapa 0 da renomeação), sem dado real.
const BACKUP_ANTIGO = new URL("../docs/renomeacao/backup-antigo-demo.rpgterra", import.meta.url);
const SENHA_DEMO = "senha-teste-demo-2026";
const memory = (initial = {}) => { const data = new Map(Object.entries(initial)); return { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key), snapshot: () => Object.fromEntries(data) }; };
const noDatabase = { databases: async () => [] };

test("mapa: nomes novos únicos, no padrão terra-<kebab-case ASCII>, e inverso exato", () => {
  const novos = Object.values(MAPA_CHAVES);
  assert.equal(new Set(novos).size, novos.length, "dois nomes antigos não podem cair no mesmo nome novo");
  for (const [antiga, nova] of Object.entries(MAPA_CHAVES)) {
    assert.match(antiga, /^rpg-terra-[a-z0-9-]+$/);
    assert.match(nova, /^terra-[a-z0-9-]+$/, `${nova}: ASCII, sem acento, kebab-case`);
    assert.equal(chaveNova(antiga), nova);
    assert.equal(chaveAntiga(nova), antiga);
    assert.equal(chaveAntigaConhecida(antiga), true);
  }
  for (const chave of CHAVES_SEM_COPIA) assert.ok(Object.hasOwn(MAPA_CHAVES, chave), `${chave} sem cópia ainda tem nome novo`);
  for (const chave of CHAVES_ANTIGAS_PROIBIDAS) assert.equal(chaveAntigaConhecida(chave), true);
  assert.equal(chaveNova("terra-alunos"), null);
  assert.equal(chaveNova("toString"), null, "propriedades herdadas não contam");
  assert.match(MARCA_MIGRACAO, /^terra-[a-z0-9-]+$/);
});

test("mapa cobre toda chave antiga do catálogo do backup (nenhuma fica sem destino)", () => {
  const antigas = Object.keys(BACKUP_STORAGE_CATALOGO).map(chave => chaveAntiga(chave) ?? chave).filter(chave => chave.startsWith("rpg-terra-"));
  assert.ok(antigas.length >= 40);
  for (const chave of antigas) assert.equal(chaveAntigaConhecida(chave), true, `${chave} sem lugar no mapa`);
});

test("migrarLegado: entrada antiga ganha cópia nova, nada é apagado e o texto é idêntico", () => {
  const antes = { "rpg-terra-practitioners": '[{"id":"aluno-1","name":"Ana"}]', "rpg-terra-workout-history": '{"Ana":[]}', "rpg-terra-sync-queue-v1": '{"pending":["rpg-terra-practitioners"]}', "outro-app": "x" };
  const { documentos, copiadas } = migrarLegado(antes);
  assert.equal(documentos["terra-alunos"], antes["rpg-terra-practitioners"]);
  assert.equal(documentos["terra-historico-treinos"], antes["rpg-terra-workout-history"]);
  for (const [chave, valor] of Object.entries(antes)) assert.equal(documentos[chave], valor, `${chave} continua igual`);
  assert.equal(documentos["terra-nuvem-fila-v1"], '{"pending":["terra-alunos"]}', "fila da nuvem é copiada com os nomes de chave traduzidos (alteração não enviada continua na fila)");
  assert.deepEqual(copiadas, [["rpg-terra-practitioners", "terra-alunos"], ["rpg-terra-workout-history", "terra-historico-treinos"], ["rpg-terra-sync-queue-v1", "terra-nuvem-fila-v1"]]);
  assert.deepEqual(Object.keys(antes).length, 4, "a entrada não é alterada");
});

test("migrarLegado é idempotente e deixa dado desconhecido intacto", () => {
  const entrada = { "rpg-terra-cycle-plans": '{"Ana":{"totalCycles":3}}', "rpg-terra-chave-futura-v9": "?", "terra-alunos": "[]", "lixo": "\u0000" };
  const uma = migrarLegado(entrada).documentos, duas = migrarLegado(uma).documentos;
  assert.deepEqual(duas, uma);
  assert.equal(uma["rpg-terra-chave-futura-v9"], "?", "chave antiga desconhecida passa intacta e não ganha cópia");
  assert.equal(uma["terra-chave-futura-v9"], undefined);
  assert.equal(uma.lixo, "\u0000");
  assert.equal(uma["terra-planos-ciclo"], entrada["rpg-terra-cycle-plans"]);
  assert.throws(() => migrarLegado(null), TypeError);
  assert.throws(() => migrarLegado([]), TypeError);
});

test("migrarLegado: chave antiga vale sobre cópia nova parcial (a marca ainda não existia)", () => {
  const { documentos } = migrarLegado({ "rpg-terra-practitioners": '["completo"]', "terra-alunos": '["parcial"]' });
  assert.equal(documentos["terra-alunos"], '["completo"]');
});

test("linha de base: o app restaura o backup de demonstração gerado pelo app antigo", async () => {
  const text = await readFile(BACKUP_ANTIGO, "utf8");
  const file = { name: "backup-antigo-demo.rpgterra", size: Buffer.byteLength(text), text: async () => text };
  const storage = memory({ "foreign-app": "preservar" });
  const abas = { assertExclusive: async () => {}, lockPeers: () => {} };
  const prepared = await prepareBackupRestoration({ file, password: SENHA_DEMO, storage, indexedDB: noDatabase, tabs: abas });
  const outcome = await executeBackupRestoration(prepared, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage, sessionStorage: memory(), indexedDB: noDatabase, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), tabs: abas });
  assert.equal(outcome.status, "committed");
  const json = chave => JSON.parse(storage.getItem(chave));
  // o backup antigo é lido, verificado como está e restaurado com os NOMES NOVOS
  assert.equal(json("terra-alunos").length, 8, "alunos");
  assert.equal(json("terra-biblioteca-treinos").length, 6, "treinos");
  assert.equal(json("terra-exercicios-catalogo").length, 14, "exercícios");
  assert.equal(Object.values(json("terra-historico-treinos")).flat().length, 8, "registros de treino");
  assert.equal(Object.keys(json("terra-planos-ciclo")).length, 8, "planos de ciclo");
  assert.equal(Object.keys(json("terra-conquistas-inventario-v1")).length, 2, "inventário de conquistas");
  assert.equal(Object.keys(json("terra-conquistas-ativacoes-v1")).length, 2, "ativações de conquistas");
  assert.equal(prepared.candidateSummary.localStorageDocuments, 19, "documentos do backup antigo");
  assert.equal(Object.keys(storage.snapshot()).filter(chave => chave.startsWith("rpg-terra-")).length, 0, "nenhum nome antigo é gravado pela restauração");
  assert.match(prepared.safety.fileName, /^terra-pre-restauracao-\d{8}-\d{6}\.terra$/, "cópia de segurança sai no formato novo");
  assert.equal(storage.getItem("foreign-app"), "preservar");
});
