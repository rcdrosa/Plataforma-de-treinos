// E6 (M-20270101-01): os blocos já marcados do treino em andamento, guardados para quando o aluno fecha no meio e reabre.
// Regras (Vinicius, 01/01/2027):
//   - ficam SÓ neste navegador (a chave é "exclude" no catálogo do backup: não sobe para a nuvem nem entra na cópia);
//   - um treino em andamento por vez: do aluno (id) e do treino abertos. Abrir outro aluno, outro treino ou uma prescrição
//     com blocos diferentes descarta o que estava guardado; concluir também;
//   - guarda o id do aluno, o treino, a prescrição e os ids dos blocos. Sem nome, sem PIN, sem carga;
//   - guardar ou devolver marcas nunca cria registro: quem registra é só a conclusão (conclusao-treino).
// Regra pura: recebe o storage (no app, o appStorage).
export const BLOCOS_MARCADOS_KEY = "terra-blocos-marcados-v1";

/** O conteúdo dos blocos em texto, com as chaves em ordem (o banco da nuvem pode devolvê-las noutra ordem). */
export function formaDosBlocos(blocos) {
  return JSON.stringify(blocos ?? [], (_, v) => (v !== null && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
}

/** `sessao`: { alunoId, treinoId, prescricao, forma }. Sem bloco marcado, não sobra nada guardado. */
export function guardarBlocosMarcados(storage, sessao, blocos) {
  const atual = storage.getItem(BLOCOS_MARCADOS_KEY);
  if (!sessao?.alunoId || !sessao.treinoId || !blocos.length) { if (atual !== null) storage.removeItem(BLOCOS_MARCADOS_KEY); return; }
  const { alunoId, treinoId, prescricao, forma } = sessao;
  const novo = JSON.stringify({ version: 1, alunoId, treinoId, prescricao, forma, blocos });
  if (novo !== atual) storage.setItem(BLOCOS_MARCADOS_KEY, novo);
}

/** Os blocos marcados desta mesma sessão (mesmo aluno, treino, prescrição e blocos), ou []. Não grava nada. */
export function lerBlocosMarcados(storage, sessao) {
  let g;
  try { g = JSON.parse(storage.getItem(BLOCOS_MARCADOS_KEY) ?? "null"); } catch { return []; }
  if (!g || g.version !== 1 || !Array.isArray(g.blocos)) return [];
  if (!sessao?.alunoId || ["alunoId", "treinoId", "prescricao", "forma"].some((campo) => g[campo] !== sessao[campo])) return [];
  return g.blocos.filter((id) => typeof id === "string");
}

/** O aluno concluiu: nada a retomar. As marcas de OUTRO aluno (aberto noutra aba) ficam. */
export function descartarBlocosMarcados(storage, alunoId) {
  let g;
  try { g = JSON.parse(storage.getItem(BLOCOS_MARCADOS_KEY) ?? "null"); } catch { /* estragado: sai */ }
  if (g?.alunoId && g.alunoId !== alunoId) return;
  if (storage.getItem(BLOCOS_MARCADOS_KEY) !== null) storage.removeItem(BLOCOS_MARCADOS_KEY);
}
