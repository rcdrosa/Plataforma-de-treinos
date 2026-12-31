// A2 (M-20261230-02): reancoragem EXPLÍCITA da ativação das conquistas automáticas de um aluno.
//
// A ativação (terra-conquistas-ativacoes-v1) aponta para a conclusão que ligou as conquistas do aluno (a âncora); só as
// conclusões dali em diante contam. Se a âncora sumiu do histórico, a avaliação automática falha FECHADA
// (persistencia-conquistas-reais.mjs, "activation_anchor_missing"): nada é concedido. Isso continua igual.
//
// Esta função é a ação explícita do administrador, NÃO ligada a nenhuma tela (a tela, com confirmação digitada, depende
// de decisão do Vinicius). Ela só troca a âncora do aluno pela conclusão MAIS ANTIGA que ainda existe no histórico:
//   * recusa se a âncora atual ainda existe, se o aluno não tem ativação, se não há conclusão dele, ou se `entradaId`
//     não é exatamente a conclusão mais antiga (o administrador confirma qual é);
//   * sem `gravar: true`, só devolve o que mudaria (antes e depois); com `gravar: true`, grava só a ativação, guardando
//     a âncora antiga em `reanchoredFrom` (para conferência e para desfazer à mão);
//   * NÃO concede nada, NÃO grava inventário, NÃO mexe em XP, histórico nem outros alunos. A próxima avaliação
//     automática (abertura do app ou conclusão) é que passa a contar a partir da nova âncora, pela regra de sempre.
// Regra pura: o armazenamento vem de fora.
import { REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION, REAL_ATIVACOES_CONQUISTA_STORAGE_KEY, readRealAtivacoesConquista, realRegistrosConquistaFromAnchor } from "./persistencia-conquistas-reais.mjs";

const HISTORICO_KEY = "terra-historico-treinos";
const dataCivil = (valor) => (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null);
const tempo = (registro) => { const t = Date.parse(registro?.completedAt); return Number.isNaN(t) ? Infinity : t; };
const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);

function lerHistorico(storage) {
  const raw = storage.getItem(HISTORICO_KEY);
  if (raw === null) return { ok: true, historico: {} };
  try { const valor = JSON.parse(raw); return ehObjeto(valor) ? { ok: true, historico: valor } : { ok: false }; } catch { return { ok: false }; }
}

/**
 * reancorarAtivacaoConquistas(storage, alunoId, entradaId, { gravar, now }) ->
 *   { aplicavel: false, motivo } | { aplicavel: true, gravou, antes, depois, ativacao }
 * motivo: "ativacao-ilegivel" | "sem-ativacao" | "historico-ilegivel" | "ancora-presente" | "sem-conclusao" |
 *         "entrada-nao-e-a-mais-antiga" | "data-invalida".
 */
export function reancorarAtivacaoConquistas(storage, alunoId, entradaId, { gravar = false, now = () => new Date().toISOString() } = {}) {
  const ativacoes = readRealAtivacoesConquista(storage);
  if (!ativacoes.compatible) return { aplicavel: false, motivo: "ativacao-ilegivel" };
  const atual = ativacoes.document.activations.find((item) => item.practitionerId === alunoId) || null;
  if (!atual) return { aplicavel: false, motivo: "sem-ativacao" };
  const lido = lerHistorico(storage);
  if (!lido.ok) return { aplicavel: false, motivo: "historico-ilegivel" };
  const perfil = { id: alunoId, name: "" };
  if (realRegistrosConquistaFromAnchor({ profile: perfil, history: lido.historico, activation: atual }).compatible) return { aplicavel: false, motivo: "ancora-presente" };
  const doAluno = Object.values(lido.historico).filter(Array.isArray).flat().filter((item) => item?.studentId === alunoId && typeof item?.id === "string" && item.id);
  if (!doAluno.length) return { aplicavel: false, motivo: "sem-conclusao" };
  const maisAntiga = [...doAluno].sort((a, b) => tempo(a) - tempo(b) || String(a.date).localeCompare(String(b.date)))[0];
  if (entradaId !== maisAntiga.id) return { aplicavel: false, motivo: "entrada-nao-e-a-mais-antiga", maisAntiga: { id: maisAntiga.id, date: maisAntiga.date ?? null } };
  if (!dataCivil(maisAntiga.date)) return { aplicavel: false, motivo: "data-invalida" };
  const antes = { activationWorkoutEntryId: atual.activationWorkoutEntryId, activationCivilDate: atual.activationCivilDate };
  const depois = { activationWorkoutEntryId: maisAntiga.id, activationCivilDate: maisAntiga.date };
  const ativacao = {
    schemaVersion: REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION, practitionerId: alunoId, ...depois, createdAt: now(),
    reanchoredFrom: { ...antes, createdAt: atual.createdAt },
  };
  if (!gravar) return { aplicavel: true, gravou: false, antes, depois, ativacao };
  if (Number.isNaN(Date.parse(ativacao.createdAt))) return { aplicavel: false, motivo: "data-invalida" };
  const documento = {
    schemaVersion: REAL_ATIVACOES_CONQUISTA_SCHEMA_VERSION,
    activations: [...ativacoes.document.activations.filter((item) => item.practitionerId !== alunoId), ativacao].sort((a, b) => a.practitionerId.localeCompare(b.practitionerId)),
  };
  storage.setItem(REAL_ATIVACOES_CONQUISTA_STORAGE_KEY, JSON.stringify(documento));
  return { aplicavel: true, gravou: true, antes, depois, ativacao };
}
