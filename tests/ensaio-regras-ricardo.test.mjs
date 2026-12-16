// Ensaio de ponta a ponta do lote regras-ricardo-lgpd, numa CÓPIA em memória dos dados de demonstração
// (os 6 alunos de demonstração com os mesmos ids de dados-iniciais.ts, mais uma segunda "Luiza"). Nada de navegador,
// nada de nuvem real: só as funções que o app usa, em sequência, sobre o mesmo armazenamento.
//   1. backup ANTIGO (dados guardados pelo nome) é restaurado;
//   2. a leitura migra nome -> id; o nome repetido (duas Luizas) fica de lado, sem apagar;
//   3. uma aba com a versão antiga grava o plano padrão pelo nome: a prescrição guardada pelo id continua;
//   4. exercício aposentado que foi usado num treino antigo: não pode ser excluído de vez e continua com nome;
//   5. aluno arquivado é excluído de vez: o nome dele some dos dados; os outros alunos não mudam.
import test from "node:test";
import assert from "node:assert/strict";
import { PENDENTES_POR_NOME, lerDocumentoPorAluno, lerHistoricoGuardado } from "../src/funcionalidades/alunos/chave-aluno.mjs";
import { alunoArquivado, arquivarAluno, excluirAlunoDeVezGuardado } from "../src/funcionalidades/alunos/arquivo-aluno.mjs";
import { generateEncryptedBackup } from "../src/funcionalidades/backup/exportacao-backup.mjs";
import { RESTORATION_CONFIRMATION_PHRASE, createMemoryActiveStore, createMemoryRecoveryStore, executeBackupRestoration, prepareBackupRestoration } from "../src/funcionalidades/backup/restauracao-backup.mjs";
import { catalogoComAposentados, exercicioQuarentena, permanentlyDeleteExercicio, referenciasExercicioGuardadas } from "../src/funcionalidades/exercicios/biblioteca-exercicios.mjs";

const PLANOS = "terra-planos-ciclo", FREQUENCIA = "terra-registro-frequencia", HISTORICO = "terra-historico-treinos", SUBSTITUICOES = "terra-exercicios-substituicoes", CARGAS = "terra-exercicios-cargas";
const demo = (nome, extra = {}) => ({ id: `practitioner-${nome.toLowerCase()}`, name: nome, role: "practitioner", active: true, quarantined: false, ...extra });
const alunosDemo = ["Ana", "Carlos", "Luiza", "Marcos", "Beatriz", "Davi"].map((nome) => demo(nome));
const luiza2 = demo("Luiza", { id: "practitioner-luiza-2" });
const AGACHAMENTO = "catalog-exercise-test-squat", NUNCA_USADO = "catalog-exercise-ensaio-nunca-usado";
const exercicio = (id, name) => ({ id, name, laterality: "bilateral", measureType: "repetitions" });
const treinoAntigo = (id, nome, extra = {}) => ({ id, studentId: nome, studentName: nome, date: "2026-10-01", completedAt: "2026-10-01T10:00:00.000Z", workoutId: "w-antigo", workoutName: "Treino antigo", letter: "A",
  blocks: [{ id: "b1", name: "Bloco 1", rounds: 1, completed: true, exercises: [{ id: AGACHAMENTO, catalogExerciseId: AGACHAMENTO, name: "Agachamento", load: "40" }] }], ...extra });
const planoPrescrito = { totalCycles: 3, workoutIds: ["w-antigo", "w-b"], completed: [{ workoutId: "w-antigo", date: "2026-10-01" }], assignedAt: "2026-09-20", updatedAt: "2026-10-01" };

function memoria(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    get length() { return dados.size; },
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => { dados.set(k, String(v)); },
    removeItem: (k) => { dados.delete(k); },
    json: (k) => JSON.parse(dados.get(k)),
    tudo: () => [...dados.values()].join("\n"),
  };
}

test("ensaio: backup antigo por nome -> migração -> aba antiga -> exercício aposentado -> excluir de vez", async () => {
  // Backup ANTIGO: dados guardados pelo nome (como a versão anterior gravava).
  const antigo = {
    "terra-alunos": JSON.stringify([...alunosDemo, luiza2]),
    [PLANOS]: JSON.stringify({ Ana: planoPrescrito, Carlos: { ...planoPrescrito, totalCycles: 2 } }),
    [FREQUENCIA]: JSON.stringify({ Ana: ["2026-10-01"], Carlos: ["2026-10-02"], Luiza: ["2026-10-03"] }),
    [HISTORICO]: JSON.stringify({ Ana: [treinoAntigo("completion-ana-1", "Ana")], Carlos: [treinoAntigo("completion-carlos-1", "Carlos")], Luiza: [treinoAntigo("completion-luiza-1", "Luiza")] }),
    [SUBSTITUICOES]: JSON.stringify({ Carlos: [{ id: "s-carlos", workoutId: "w-antigo", fromExerciseId: AGACHAMENTO, toExerciseId: "x" }] }),
    [CARGAS]: JSON.stringify({ Marcos: { [AGACHAMENTO]: [{ load: "50", date: "2026-10-04", recordedAt: "2026-10-04T10:00:00.000Z" }] } }),
  };
  const password = "senha ficticia do ensaio 2026", noDatabase = { databases: async () => [] }, clock = () => new Date("2026-12-17T12:00:00.000Z");
  let serial = 0; const uuid = () => `op-ensaio-${++serial}`;
  const gerado = await generateEncryptedBackup({ storage: memoria(antigo), indexedDB: noDatabase, password, now: clock, randomUUID: uuid });
  const file = { name: gerado.fileName, size: gerado.blob.size, text: () => gerado.blob.text() };

  // 1. restaurar numa cópia que já tinha outra coisa
  const copia = memoria({ "terra-alunos": JSON.stringify([demo("Outro")]) });
  const prepared = await prepareBackupRestoration({ file, password, storage: copia, indexedDB: noDatabase, now: clock, randomUUID: uuid, tabs: { assertExclusive: async () => {} } });
  const outcome = await executeBackupRestoration(prepared, { safetySaved: true, replaceAll: true, phrase: RESTORATION_CONFIRMATION_PHRASE }, { storage: copia, indexedDB: noDatabase, recoveryStore: createMemoryRecoveryStore(), activeStore: createMemoryActiveStore(), now: clock, randomUUID: uuid });
  assert.equal(outcome.status, "committed");

  // 2. leitura (como na abertura do app): nome -> id; duas Luizas ficam de lado
  const planos = lerDocumentoPorAluno(copia, PLANOS).mapa;
  const frequencia = lerDocumentoPorAluno(copia, FREQUENCIA);
  const historico = lerHistoricoGuardado(copia).valor;
  lerDocumentoPorAluno(copia, SUBSTITUICOES); lerDocumentoPorAluno(copia, CARGAS);
  assert.deepEqual(planos["practitioner-ana"], planoPrescrito);
  assert.deepEqual(frequencia.mapa, { "practitioner-ana": ["2026-10-01"], "practitioner-carlos": ["2026-10-02"] });
  assert.deepEqual(frequencia.conflitos.map((c) => [c.nome, c.motivo]), [["Luiza", "nome-repetido"]]);
  assert.deepEqual(copia.json(FREQUENCIA)[PENDENTES_POR_NOME], { Luiza: ["2026-10-03"] }, "nada da Luiza foi apagado");
  assert.equal(historico["practitioner-carlos"][0].studentId, "practitioner-carlos");
  assert.deepEqual(Object.keys(copia.json(CARGAS)), ["practitioner-marcos"]);

  // 3. aba com a versão antiga grava o plano padrão da Ana pelo nome, com data de hoje
  const padrao = { totalCycles: 6, workoutIds: ["a", "b", "c"], completed: [], assignedAt: "2026-12-17", updatedAt: "2026-12-17" };
  copia.setItem(PLANOS, JSON.stringify({ ...copia.json(PLANOS), Ana: padrao }));
  assert.deepEqual(lerDocumentoPorAluno(copia, PLANOS).mapa["practitioner-ana"], planoPrescrito, "a prescrição do professor continua");
  assert.deepEqual(copia.json(PLANOS)[PENDENTES_POR_NOME].Ana, padrao, "o plano da aba antiga ficou de lado");

  // 4. aposentar o Agachamento (usado no treino antigo) e um exercício nunca usado
  let ativos = [exercicio(AGACHAMENTO, "Agachamento"), exercicio(NUNCA_USADO, "Exercício do ensaio")], aposentados = [];
  for (const id of [AGACHAMENTO, NUNCA_USADO]) ({ active: ativos, quarantine: aposentados } = exercicioQuarentena(ativos, aposentados, id, "2026-12-17T12:00:00.000Z"));
  assert.deepEqual(ativos, [], "aposentados saem da lista de montar treino");
  assert.deepEqual(catalogoComAposentados(ativos, aposentados).map((e) => e.name), ["Agachamento", "Exercício do ensaio"], "a leitura de treinos antigos ainda acha o nome");
  const refsAgachamento = referenciasExercicioGuardadas(copia, AGACHAMENTO);
  assert.ok(refsAgachamento.includes("Registros e histórico"), `referências: ${refsAgachamento.join(", ")}`);
  assert.equal(permanentlyDeleteExercicio(aposentados, AGACHAMENTO, "excluir", refsAgachamento).reason, "in-use");
  assert.equal(permanentlyDeleteExercicio(aposentados, AGACHAMENTO, "excluir").reason, "references-unknown", "sem lista de referências não exclui");
  const semUso = permanentlyDeleteExercicio(aposentados, NUNCA_USADO, "excluir", referenciasExercicioGuardadas(copia, NUNCA_USADO));
  assert.equal(semUso.applied, true);
  assert.ok(lerHistoricoGuardado(copia).valor["practitioner-ana"][0].blocks[0].exercises[0].name === "Agachamento", "o treino antigo continua com o nome");

  // 5. arquivar o Carlos e excluir de vez
  copia.setItem("terra-alunos", JSON.stringify(arquivarAluno(copia.json("terra-alunos"), "practitioner-carlos")));
  assert.ok(alunoArquivado(copia.json("terra-alunos").find((a) => a.id === "practitioner-carlos")));
  const antesAna = { plano: lerDocumentoPorAluno(copia, PLANOS).mapa["practitioner-ana"], historico: lerHistoricoGuardado(copia).valor["practitioner-ana"] };
  const exclusao = excluirAlunoDeVezGuardado(copia, "practitioner-carlos", "2026-12-17T12:00:00.000Z");
  assert.equal(exclusao.aplicado, true);
  const carlos = copia.json("terra-alunos").find((a) => a.id === "practitioner-carlos");
  assert.match(carlos.name, /^Aluno removido \d{3}$/);
  assert.doesNotMatch(copia.tudo(), /"Carlos"/, "o nome Carlos não aparece mais como valor guardado");
  assert.equal(lerDocumentoPorAluno(copia, PLANOS).mapa["practitioner-carlos"], undefined, "plano do excluído sai");
  assert.equal(lerHistoricoGuardado(copia).valor["practitioner-carlos"][0].studentName, carlos.name, "treinos ficam, anônimos");
  assert.deepEqual(lerDocumentoPorAluno(copia, PLANOS).mapa["practitioner-ana"], antesAna.plano, "a Ana não muda");
  assert.deepEqual(lerHistoricoGuardado(copia).valor["practitioner-ana"], antesAna.historico);
  assert.deepEqual(copia.json(FREQUENCIA)[PENDENTES_POR_NOME], { Luiza: ["2026-10-03"] }, "pendentes de outro nome continuam");
  // Achado conhecido (registrado no relatório): ids que contêm o nome continuam ("practitioner-carlos", "completion-carlos-1").
  assert.match(copia.tudo(), /completion-carlos-1/);
});
