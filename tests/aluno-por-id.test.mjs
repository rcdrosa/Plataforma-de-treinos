// Parte B do lote regras-ricardo-lgpd: os dados de cada aluno ficam guardados pelo ID dele, não pelo nome.
// Testa EXECUTANDO: a migração (nome -> id), o que fica de lado em `pendentesPorNome`, a gravação que preserva
// o que ficou de lado, a conclusão de treino por id, a restauração de um backup antigo (por nome) e a nuvem.
import test from "node:test";
import assert from "node:assert/strict";
import {
  DOCUMENTOS_POR_ALUNO,
  PENDENTES_POR_NOME,
  alunoComMesmoNome,
  gravarDocumentoPorAluno,
  lerDocumentoPorAluno,
  migrarDocumentoPorAluno,
  resolverAlunoIdRegistro,
} from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { createConclusaoTreino, commitConclusaoTreino } from "../src/funcionalidades/treinos/operacoes-treino.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE, createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { createCloudSync, historicoRow } from "../src/funcionalidades/nuvem/sincronizacao-nuvem.mjs";
import { planImport } from "../src/funcionalidades/nuvem/importacao-nuvem.mjs";
import { completedCiclosForAlunos } from "../src/funcionalidades/treinadores/perfis-treinador.mjs";
import { mensalAlunoRanking } from "../src/funcionalidades/acompanhamento/frequencia-mensal.mjs";
import { validateCadastroAluno } from "../src/funcionalidades/alunos/cadastro-aluno.mjs";
import { fakeCloud, memoryStorage } from "./helpers/fake-cloud.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const PLANOS = "terra-planos-ciclo", FREQUENCIA = "terra-registro-frequencia", HISTORICO = "terra-historico-treinos", SUBSTITUICOES = "terra-exercicios-substituicoes", CARGAS = "terra-exercicios-cargas";
const aluno = (id, name, extra = {}) => ({ id, name, role: "practitioner", active: true, quarantined: false, ...extra });
const ana = aluno("practitioner-ana", "Ana"), bia = aluno("practitioner-bia", "Bia");
const anaA = aluno("practitioner-ana-1", "Ana Souza"), anaB = aluno("practitioner-ana-2", "Ana Souza");
const plano = (extra = {}) => ({ totalCycles: 2, workoutIds: ["w1", "w2"], completed: [], assignedAt: "2026-12-01", updatedAt: "2026-12-01T10:00:00.000Z", ...extra });
const registro = (id, extra = {}) => ({ id, studentName: "Ana", date: "2026-12-02", completedAt: "2026-12-02T10:00:00.000Z", workoutId: "w1", workoutName: "Treino 1", letter: "A", blocks: [], ...extra });

function memoria(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  const gravacoes = [];
  return {
    get length() { return dados.size; },
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => { gravacoes.push(k); dados.set(k, String(v)); },
    removeItem: (k) => { dados.delete(k); },
    gravacoes,
    json: (k) => JSON.parse(dados.get(k)),
    snapshot: () => Object.fromEntries(dados),
  };
}

test("migração: plano, frequência, histórico e substituições guardados pelo NOME passam para o ID", () => {
  const armadilha = armarNavegador();
  let planos, frequencia, historico, substituicoes;
  try {
    planos = migrarDocumentoPorAluno(PLANOS, { Ana: plano(), Bia: plano({ totalCycles: 5 }) }, [ana, bia]);
    frequencia = migrarDocumentoPorAluno(FREQUENCIA, { Ana: ["2026-12-01", "2026-12-02"] }, [ana, bia]);
    historico = migrarDocumentoPorAluno(HISTORICO, { Ana: [registro("h1", { studentId: "Ana" }), registro("h2")] }, [ana, bia]);
    substituicoes = migrarDocumentoPorAluno(SUBSTITUICOES, { Bia: [{ id: "s1", workoutId: "w1" }] }, [ana, bia]);
  } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "regra pura: não toca o navegador");
  assert.deepEqual(planos.documento, { "practitioner-ana": plano(), "practitioner-bia": plano({ totalCycles: 5 }) });
  assert.equal(planos.mudou, true);
  assert.deepEqual(frequencia.documento, { "practitioner-ana": ["2026-12-01", "2026-12-02"] });
  assert.deepEqual(substituicoes.documento, { "practitioner-bia": [{ id: "s1", workoutId: "w1" }] });
  const registros = historico.documento["practitioner-ana"];
  assert.deepEqual(registros.map((r) => [r.id, r.studentId, r.studentName]), [["h1", "practitioner-ana", "Ana"], ["h2", "practitioner-ana", "Ana"]], "studentId vira o id; o nome fica como rótulo");
});

test("renomear o aluno depois da migração não solta o plano (a chave é o id)", () => {
  const { documento } = migrarDocumentoPorAluno(PLANOS, { Ana: plano() }, [ana]);
  const renomeada = { ...ana, name: "Ana Maria" };
  const depois = migrarDocumentoPorAluno(PLANOS, documento, [renomeada]);
  assert.equal(depois.mudou, false);
  assert.deepEqual(depois.documento[renomeada.id], plano());
  const ciclosConcluidos = completedCiclosForAlunos({ [renomeada.id]: plano({ completed: [{}, {}, {}, {}] }) }, [renomeada], (p) => p);
  assert.deepEqual(ciclosConcluidos.map(([id]) => id), [renomeada.id]);
});

test("dois alunos com o MESMO nome: não adivinha; a chave antiga vai inteira para pendentesPorNome", () => {
  const antigo = { "Ana Souza": plano({ totalCycles: 9 }) };
  const r = migrarDocumentoPorAluno(PLANOS, antigo, [anaA, anaB]);
  assert.deepEqual(r.documento, { [PENDENTES_POR_NOME]: { "Ana Souza": plano({ totalCycles: 9 }) } });
  assert.equal(r.documento[anaA.id], undefined);
  assert.equal(r.documento[anaB.id], undefined);
  assert.deepEqual(r.conflitos, [{ nome: "Ana Souza", motivo: "nome-repetido", ids: [anaA.id, anaB.id] }]);
});

test("nome sem aluno cadastrado também não é apagado: vai para pendentesPorNome", () => {
  const r = migrarDocumentoPorAluno(FREQUENCIA, { Fantasma: ["2026-11-30"], Ana: ["2026-12-01"] }, [ana]);
  assert.deepEqual(r.documento, { "practitioner-ana": ["2026-12-01"], [PENDENTES_POR_NOME]: { Fantasma: ["2026-11-30"] } });
  assert.deepEqual(r.conflitos, [{ nome: "Fantasma", motivo: "sem-aluno", ids: [] }]);
});

test("migração rodada duas vezes dá exatamente o mesmo resultado (idempotente)", () => {
  const alunos = [ana, anaA, anaB];
  for (const [chave, antigo] of [
    [PLANOS, { Ana: plano(), "Ana Souza": plano(), Sumido: plano() }],
    [FREQUENCIA, { Ana: ["2026-12-01"], "Ana Souza": ["2026-12-03"] }],
    [HISTORICO, { Ana: [registro("h1", { studentId: "Ana" })], "Ana Souza": [registro("h9", { studentName: "Ana Souza" })] }],
    [SUBSTITUICOES, { Ana: [{ id: "s1" }] }],
    [CARGAS, { Ana: { e1: [{ load: "10 kg", date: "2026-12-01" }] } }],
  ]) {
    const primeira = migrarDocumentoPorAluno(chave, antigo, alunos);
    const segunda = migrarDocumentoPorAluno(chave, primeira.documento, alunos);
    assert.deepEqual(segunda.documento, primeira.documento, chave);
    assert.equal(segunda.mudou, false, `${chave}: segunda rodada não muda nada`);
  }
});

test("chave por nome e chave por id do mesmo aluno juntas: mescla sem duplicar e sem perder", () => {
  const historico = migrarDocumentoPorAluno(HISTORICO, { "practitioner-ana": [registro("h1", { studentId: "practitioner-ana" })], Ana: [registro("h1"), registro("h2")] }, [ana]);
  assert.deepEqual(historico.documento["practitioner-ana"].map((r) => r.id), ["h1", "h2"]);
  const frequencia = migrarDocumentoPorAluno(FREQUENCIA, { "practitioner-ana": ["2026-12-01", "2026-12-02"], Ana: ["2026-12-02", "2026-12-02", "2026-12-05"] }, [ana]);
  assert.deepEqual(frequencia.documento["practitioner-ana"], ["2026-12-01", "2026-12-02", "2026-12-02", "2026-12-05"], "dois treinos no mesmo dia continuam dois");
  const planos = migrarDocumentoPorAluno(PLANOS, { "practitioner-ana": plano({ updatedAt: "2026-12-05T00:00:00.000Z" }), Ana: plano({ updatedAt: "2026-12-01T00:00:00.000Z" }) }, [ana]);
  assert.equal(planos.documento["practitioner-ana"].updatedAt, "2026-12-05T00:00:00.000Z", "fica o plano mais novo");
});

test("chave com cara de id sem aluno na lista fica onde está (dado de quem ainda não chegou da nuvem não vira pendente)", () => {
  const r = migrarDocumentoPorAluno(PLANOS, { "practitioner-novo-123": plano() }, [ana]);
  assert.equal(r.mudou, false);
  assert.deepEqual(r.documento, { "practitioner-novo-123": plano() });
});

test("chave estranha vinda de fora (__proto__, constructor) não contamina o objeto", () => {
  const antigo = JSON.parse('{"__proto__":{"x":1},"constructor":["2026-12-01"],"Ana":["2026-12-02"]}');
  const r = migrarDocumentoPorAluno(FREQUENCIA, antigo, [ana]);
  assert.equal(({}).x, undefined);
  assert.deepEqual(Object.keys(r.documento[PENDENTES_POR_NOME]).sort(), ["__proto__", "constructor"]);
  assert.deepEqual(r.documento["practitioner-ana"], ["2026-12-02"]);
});

test("ler da gravação: converte, grava de volta UMA vez e devolve o mapa sem pendentesPorNome", () => {
  const storage = memoria({ "terra-alunos": JSON.stringify([ana, anaA, anaB]), [PLANOS]: JSON.stringify({ Ana: plano(), "Ana Souza": plano() }) });
  const primeira = lerDocumentoPorAluno(storage, PLANOS);
  assert.deepEqual(primeira.mapa, { "practitioner-ana": plano() });
  assert.deepEqual(storage.json(PLANOS), { "practitioner-ana": plano(), [PENDENTES_POR_NOME]: { "Ana Souza": plano() } });
  assert.deepEqual(storage.gravacoes, [PLANOS]);
  const segunda = lerDocumentoPorAluno(storage, PLANOS);
  assert.deepEqual(segunda.mapa, primeira.mapa);
  assert.deepEqual(storage.gravacoes, [PLANOS], "já migrado: não grava de novo");
});

test("sem lista de alunos guardada a migração não roda (nada vira pendente por engano)", () => {
  const storage = memoria({ [PLANOS]: JSON.stringify({ Ana: plano() }) });
  const r = lerDocumentoPorAluno(storage, PLANOS);
  assert.deepEqual(r.mapa, { Ana: plano() });
  assert.deepEqual(storage.gravacoes, []);
});

test("gravar um mapa novo preserva o que está em pendentesPorNome", () => {
  const storage = memoria({ "terra-alunos": JSON.stringify([ana]), [FREQUENCIA]: JSON.stringify({ "practitioner-ana": ["2026-12-01"], [PENDENTES_POR_NOME]: { Fantasma: ["2026-01-01"] } }) });
  const r = gravarDocumentoPorAluno(storage, FREQUENCIA, { "practitioner-ana": ["2026-12-01", "2026-12-08"] });
  assert.deepEqual(r.mapa, { "practitioner-ana": ["2026-12-01", "2026-12-08"] });
  assert.deepEqual(storage.json(FREQUENCIA), { "practitioner-ana": ["2026-12-01", "2026-12-08"], [PENDENTES_POR_NOME]: { Fantasma: ["2026-01-01"] } });
});

test("conclusão de treino grava pelo id: dois alunos com o mesmo nome não dividem plano, frequência nem histórico", () => {
  const workout = { id: "w1", name: "Treino 1", blocks: [{ id: "b1", name: "Bloco", rounds: 1, exercises: [] }] };
  const planos = { [anaA.id]: plano({ workoutIds: ["w1"] }), [anaB.id]: plano({ workoutIds: ["w1"] }) };
  const result = createConclusaoTreino({ studentName: anaA.name, practitionerId: anaA.id, workout, plan: planos[anaA.id], letter: "A", sequence: "A", date: "2026-12-10", completedAt: "2026-12-10T10:00:00.000Z", blocks: [], trainingLog: {}, workoutHistory: {}, cyclePlans: planos, executionId: "exec-1" });
  assert.equal(result.applied, true);
  assert.deepEqual(Object.keys(result.trainingLog), [anaA.id]);
  assert.deepEqual(Object.keys(result.workoutHistory), [anaA.id]);
  assert.equal(result.cyclePlans[anaA.id].completed.length, 1);
  assert.equal(result.cyclePlans[anaB.id].completed.length, 0, "a outra Ana Souza não avança");
  assert.equal(result.entry.studentId, anaA.id);
  assert.equal(result.entry.studentName, "Ana Souza");
  assert.doesNotMatch(result.entry.id, /ana-souza/i, "o id do registro novo não carrega o nome");
  const storage = memoria({ "terra-alunos": JSON.stringify([anaA, anaB]), [FREQUENCIA]: JSON.stringify({ [PENDENTES_POR_NOME]: { Velho: ["2025-01-01"] } }) });
  commitConclusaoTreino(storage, result);
  assert.deepEqual(storage.json(FREQUENCIA), { [anaA.id]: ["2026-12-10"], [PENDENTES_POR_NOME]: { Velho: ["2025-01-01"] } }, "a conclusão não apaga o que ficou pendente");
});

test("backup antigo (chaves por nome) restaura como está e a leitura seguinte passa pela mesma migração", async () => {
  const password = "senha ficticia segura 42", noDatabase = { databases: async () => [] }, clock = () => new Date("2026-12-17T12:00:00.000Z");
  let serial = 0; const uuid = () => `op-aluno-id-${++serial}`;
  const antigo = { "terra-alunos": JSON.stringify([ana, anaA, anaB]), [PLANOS]: JSON.stringify({ Ana: plano(), "Ana Souza": plano({ totalCycles: 3 }) }), [HISTORICO]: JSON.stringify({ Ana: [registro("h1", { studentId: "Ana" })] }) };
  const gerado = await generateEncryptedBackup({ storage: memoria(antigo), indexedDB: noDatabase, password, now: clock, randomUUID: uuid });
  const file = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };
  const storage = memoria({ "terra-alunos": JSON.stringify([bia]) });
  const prepared = await prepareBackupRestoration({ file, password, storage, indexedDB: noDatabase, now: clock, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  const outcome = await executeBackupRestoration(prepared, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage, indexedDB: noDatabase, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), now: clock, randomUUID: uuid });
  assert.equal(outcome.status, "committed");
  assert.equal(storage.getItem(PLANOS), antigo[PLANOS], "a restauração devolve o texto exato do backup");
  const planos = lerDocumentoPorAluno(storage, PLANOS), historico = lerDocumentoPorAluno(storage, HISTORICO);
  assert.deepEqual(planos.mapa, { "practitioner-ana": plano() });
  assert.deepEqual(storage.json(PLANOS)[PENDENTES_POR_NOME], { "Ana Souza": plano({ totalCycles: 3 }) });
  assert.equal(historico.mapa["practitioner-ana"][0].studentId, "practitioner-ana");
});

test("nuvem: practitioner_id sai resolvido pelo id; registro antigo com NOME no studentId não vira id falso", () => {
  const indice = [ana, anaA, anaB];
  assert.equal(resolverAlunoIdRegistro("practitioner-ana", registro("h1", { studentId: "practitioner-ana" }), indice), "practitioner-ana");
  assert.equal(resolverAlunoIdRegistro("Ana", registro("h1", { studentId: "Ana" }), indice), "practitioner-ana", "nome único: vira o id");
  assert.equal(resolverAlunoIdRegistro("Ana Souza", registro("h2", { studentId: "Ana Souza", studentName: "Ana Souza" }), indice), null, "nome repetido: fica sem id (não adivinha)");
  const row = historicoRow("practitioner-ana", registro("h1", { studentId: "practitioner-ana" }), indice);
  assert.equal(row.practitioner_id, "practitioner-ana");
  assert.equal(row.practitioner_name, "Ana", "o nome continua indo como rótulo");
  const plan = planImport({ localStorage: { documents: [
    { key: "terra-alunos", value: JSON.stringify(indice) },
    { key: HISTORICO, value: JSON.stringify({ Ana: [registro("h1", { studentId: "Ana" })], "Ana Souza": [registro("h2", { studentName: "Ana Souza", studentId: "Ana Souza" })] }) },
  ] } });
  assert.deepEqual(plan.history.map((h) => [h.id, h.practitioner_id]), [["h1", "practitioner-ana"], ["h2", null]]);
});

test("nuvem: o pendente também sobe (sem id), registro novo chega na chave do id e nada vira exclusão", async () => {
  const semTimer = { set: () => 0, clear: () => {} };
  const cloud = fakeCloud({ docs: { "terra-alunos": [ana] } });
  // este computador já está no formato novo, com um registro antigo que ficou de lado (nome sem aluno)
  const aqui = memoryStorage({ "terra-alunos": JSON.stringify([ana]), [HISTORICO]: JSON.stringify({ "practitioner-ana": [registro("h1", { studentId: "practitioner-ana" })], [PENDENTES_POR_NOME]: { Velho: [registro("h-velho", { studentName: "Velho", studentId: "Velho" })] } }) });
  const motor = createCloudSync({ storage: aqui, remote: cloud.remote, debounceMs: 0, timers: semTimer });
  assert.equal((await motor.hydrate()).status, "ok");
  await motor.flush();
  const linhas = () => [...cloud.state.history.values()].map((l) => [l.id, l.practitioner_id, l.deleted_at]).sort();
  assert.deepEqual(linhas(), [["h-velho", null, null], ["h1", "practitioner-ana", null]]);
  // outro computador (já no formato novo) grava um treino da Ana com practitioner_id
  cloud.other.putHistory({ id: "h5", practitioner_id: "practitioner-ana", practitioner_name: "Ana", workout_id: "w1", workout_name: "Treino 1", letter: "A", completed_date: "2026-12-05", completed_at: "2026-12-05T10:00:00.000Z", entry: registro("h5", { studentId: "practitioner-ana", date: "2026-12-05", completedAt: "2026-12-05T10:00:00.000Z" }) });
  await motor.refresh();
  const doc = JSON.parse(aqui.getItem(HISTORICO));
  assert.deepEqual(doc["practitioner-ana"].map((r) => r.id), ["h1", "h5"], "entra na chave do id, não do nome");
  assert.deepEqual(doc[PENDENTES_POR_NOME].Velho.map((r) => r.id), ["h-velho"], "o pendente continua guardado");
  motor.markDirty(HISTORICO);
  await motor.flush();
  assert.equal(cloud.writes().some((w) => w.startsWith("softDelete")), false, "nenhum registro é apagado na nuvem");
});

test("Hall e painéis leem o histórico pelo id", () => {
  const hoje = new Date("2026-12-15T12:00:00");
  const ranking = mensalAlunoRanking([ana, bia], { "practitioner-ana": [registro("h1", { date: "2026-12-03", completedAt: "2026-12-03T10:00:00.000Z" })] }, hoje);
  assert.deepEqual(ranking.map((p) => [p.id, p.points]), [["practitioner-ana", 1], ["practitioner-bia", 0]]);
});

test("cadastro: nome repetido é permitido e só gera um aviso", () => {
  // A1/A2: o rascunho não tem mais data de nascimento; o avatar é Avatar 1/2 (avatarVariant).
  const draft = { name: "Ana Souza", className: "Aprendiz", avatarVariant: "a", pin: "0000", counselorId: "" };
  const perfis = [{ ...anaA }];
  const validation = validateCadastroAluno({ draft, profiles: perfis, today: "2026-12-17" });
  assert.equal(validation.valid, true, "mesmo nome não bloqueia mais");
  assert.equal(alunoComMesmoNome(perfis, " ana  souza "), true);
  assert.equal(alunoComMesmoNome(perfis, "Ana Souza", anaA.id), false, "editando o próprio aluno não avisa");
  assert.equal(alunoComMesmoNome(perfis, "Bia"), false);
});

test("a lista de documentos por aluno é a esperada", () => {
  assert.deepEqual([...DOCUMENTOS_POR_ALUNO].sort(), [CARGAS, SUBSTITUICOES, HISTORICO, PLANOS, FREQUENCIA].sort());
});
