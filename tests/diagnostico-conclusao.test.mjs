// Item 1.4 (M-20261230-01): diagnóstico permanente depois de cada conclusão. A regra lê de volta, do armazenamento,
// os 4 itens que a conclusão grava e a fila da nuvem; a captura do console leva a linha para o relato de erro.
import assert from "node:assert/strict";
import test from "node:test";
import { diagnosticoConclusao, textoDiagnosticoConclusao, PREFIXO_DIAGNOSTICO } from "../src/funcionalidades/treinos/diagnostico-conclusao.mjs";
import { treinoXpRecompensaId } from "../src/funcionalidades/gamificacao/recompensas-xp.mjs";
import { instalarCapturaConsole, registrarDiagnostico } from "../src/funcionalidades/relatos/captura-console.mjs";
import { memoryStorage } from "./helpers/fake-cloud.mjs";
import { armarNavegador } from "./helpers/armadilha-navegador.mjs";

const ALUNO = "practitioner-demo", ENTRADA = "completion-demo-1", DIA = "2026-12-30";
const guardado = (extra = {}) => memoryStorage(Object.fromEntries(Object.entries({
  "terra-historico-treinos": { [ALUNO]: [{ id: ENTRADA }] },
  "terra-planos-ciclo": { [ALUNO]: { completed: [{ historyEntryId: ENTRADA }] } },
  "terra-registro-frequencia": { [ALUNO]: [DIA] },
  "terra-alunos": [{ id: ALUNO, xpRewardIds: [treinoXpRecompensaId(ALUNO, ENTRADA)] }],
  "terra-nuvem-fila-v1": { pending: ["terra-historico-treinos"], conflicts: [] },
  ...extra,
}).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])));

test("conclusão completa: os 4 itens aparecem e a fila mostra o que ainda não subiu", () => {
  const armadilha = armarNavegador();
  let d;
  try { d = diagnosticoConclusao(guardado(), { alunoId: ALUNO, entryId: ENTRADA, data: DIA }); } finally { armadilha.desarmar(); }
  assert.deepEqual(armadilha.acessos, [], "não toca no navegador");
  assert.deepEqual(d, { historico: true, plano: true, frequencia: true, xp: true, naFila: ["historico"], filaLegivel: true });
  const texto = textoDiagnosticoConclusao(d, { alunoId: ALUNO, entryId: ENTRADA });
  assert.ok(texto.startsWith(PREFIXO_DIAGNOSTICO));
  assert.match(texto, /histórico sim, plano sim, frequência sim, xp sim; na fila da nuvem: historico/);
});

test("conclusão que sumiu do histórico e do plano (o caso relatado) aparece como NÃO; documento ilegível não quebra", () => {
  const d = diagnosticoConclusao(guardado({ "terra-historico-treinos": { [ALUNO]: [] }, "terra-planos-ciclo": "{quebrado", "terra-nuvem-fila-v1": { pending: [] } }), { alunoId: ALUNO, entryId: ENTRADA, data: DIA });
  assert.equal(d.historico, false);
  assert.equal(d.plano, null, "plano ilegível = null, sem lançar");
  assert.match(textoDiagnosticoConclusao(d, { alunoId: ALUNO, entryId: ENTRADA }), /histórico NÃO, plano ilegível, frequência sim, xp sim; na fila da nuvem: nada/);
  // chave que vem de fora não acessa o protótipo
  assert.equal(diagnosticoConclusao(guardado(), { alunoId: "__proto__", entryId: ENTRADA, data: DIA }).historico, false);
});

// Na 1ª versão a captura trocava o console.info global da página para pescar a linha; com isso o Jogo Kids
// (navegador-kids-comemoracao, -monstro, -kids) passou a falhar por tempo, e voltava a passar sem a troca
// (bisseção em docs/verificacao-treino-some/fechamento-8-*). Agora o console.info fica intacto e a linha vai
// para o relato por registrarDiagnostico.
test("a captura não troca o console.info da página; registrarDiagnostico leva a linha [diagnóstico] para o relato", () => {
  const infos = [];
  const info = (...a) => infos.push(a.join(" "));
  const alvo = { console: { error: () => {}, warn: () => {}, info }, addEventListener: () => {} };
  const captura = instalarCapturaConsole(alvo);
  assert.equal(alvo.console.info, info, "console.info continua sendo a função original");
  alvo.console.info("[nuvem] etapa ready concluída em 50 ms");
  registrarDiagnostico(alvo, `${PREFIXO_DIAGNOSTICO} conclusão x: histórico sim`);
  assert.deepEqual(captura.ultimos().map((i) => [i.nivel, i.texto]), [["diagnostico", `${PREFIXO_DIAGNOSTICO} conclusão x: histórico sim`]]);
  assert.doesNotThrow(() => registrarDiagnostico({}, "sem captura instalada"));
  assert.doesNotThrow(() => registrarDiagnostico(null, "sem alvo"));
});
