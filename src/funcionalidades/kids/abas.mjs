// Jogo Kids: várias crianças na mesma sessão, uma aba para cada. Trocar de aba pausa a outra (relógio ativo parado)
// e guarda tudo; não pede PIN. O grupo inteiro fica no appStorage (chave terra-kids-jogo-v1, classificada "exclude":
// é só deste navegador, não vai para o backup nem para a nuvem).
import { pausarRelogio, retomarRelogio, sessaoDoJson, sessaoParaJson, tempoAtivoMs } from "./sessao.mjs";

export const CHAVE_JOGO = "terra-kids-jogo-v1";

export function criarGrupo() {
  return { abas: [], ativa: null, inicio: null };
}

/** Aba nova (a sessão já montada, na fase "dado") vira a ativa; a anterior pausa. */
export function adicionarAba(grupo, sessao, agora) {
  const abas = grupo.abas.map((s) => (s.id === grupo.ativa ? pausarRelogio(s, agora) : s));
  return { ...grupo, abas: [...abas, sessao], ativa: sessao.id };
}

/** Troca para outra aba: pausa a que estava na frente e retoma a nova (se ela estiver em jogo). */
export function ativarAba(grupo, id, agora) {
  if (!grupo.abas.some((s) => s.id === id) || grupo.ativa === id) return grupo;
  const abas = grupo.abas.map((s) => {
    if (s.id === grupo.ativa) return pausarRelogio(s, agora);
    if (s.id === id) return retomarRelogio(s, agora);
    return s;
  });
  return { ...grupo, abas, ativa: id };
}

/** Troca a sessão de uma aba (depois de uma regra de sessao.mjs). O grupo começa a contar no 1º OK do dado. */
export function atualizarAba(grupo, sessao) {
  const inicio = grupo.inicio ?? sessao.inicio ?? null;
  return { ...grupo, inicio, abas: grupo.abas.map((s) => (s.id === sessao.id ? sessao : s)) };
}

export function abaAtiva(grupo) {
  return grupo.abas.find((s) => s.id === grupo.ativa) || null;
}

/** Tempo ativo de cada aba e o tempo total do grupo (desde o primeiro OK do dado). */
export function tempos(grupo, agora) {
  const porAba = Object.fromEntries(grupo.abas.map((s) => [s.id, tempoAtivoMs(s, agora)]));
  const total = grupo.inicio ? Math.max(0, agora - Date.parse(grupo.inicio)) : 0;
  return { porAba, total };
}

/** Volta a contar o relógio da aba da frente (depois de cancelar "+ Adicionar praticante" ou de recarregar). */
export function retomarAtiva(grupo, agora) {
  return { ...grupo, abas: grupo.abas.map((s) => (s.id === grupo.ativa ? retomarRelogio(s, agora) : s)) };
}

/** Fecha a aba de uma sessão que terminou E já foi salva (as outras não fecham, para nada se perder). */
export function fecharAba(grupo, id, agora) {
  const s = grupo.abas.find((x) => x.id === id);
  if (!s || s.fase !== "fim" || !s.salva) return grupo;
  const abas = grupo.abas.filter((x) => x.id !== id);
  const ativa = grupo.ativa === id ? (abas.at(-1)?.id ?? null) : grupo.ativa;
  return retomarAtiva({ ...grupo, abas, ativa, inicio: abas.length ? grupo.inicio : null }, agora);
}

/** Tira a aba de qualquer jeito: só para o "Encerrar partida", DEPOIS de o abandono estar gravado (a sessão abandonada
 *  não pode voltar a ser jogada: a conclusão dela não teria onde ser gravada). */
export function tirarAba(grupo, id, agora) {
  if (!grupo.abas.some((x) => x.id === id)) return grupo;
  const abas = grupo.abas.filter((x) => x.id !== id);
  const ativa = grupo.ativa === id ? (abas.at(-1)?.id ?? null) : grupo.ativa;
  return retomarAtiva({ ...grupo, abas, ativa, inicio: abas.length ? grupo.inicio : null }, agora);
}

/** Pausa o relógio de todas (página escondida ou saindo do jogo). */
export function pausarTudo(grupo, agora) {
  return { ...grupo, abas: grupo.abas.map((s) => pausarRelogio(s, agora)) };
}

/** Guarda o grupo; o trecho de relógio que está correndo entra no tempo ativo (nada se perde ao recarregar). */
export function grupoParaTexto(grupo, agora) {
  return JSON.stringify({ versao: 1, ativa: grupo.ativa, inicio: grupo.inicio, abas: grupo.abas.map((s) => sessaoParaJson(pausarRelogio(s, agora))) });
}

/** Lê o grupo guardado; texto estragado vira grupo vazio. As abas voltam todas pausadas. */
export function grupoDoTexto(texto) {
  try {
    const obj = JSON.parse(texto);
    if (!obj || obj.versao !== 1 || !Array.isArray(obj.abas)) return criarGrupo();
    const abas = obj.abas.map(sessaoDoJson).filter(Boolean).map((s) => ({ ...s, ativoDesde: null }));
    const ativa = abas.some((s) => s.id === obj.ativa) ? obj.ativa : (abas[0]?.id ?? null);
    return { abas, ativa, inicio: typeof obj.inicio === "string" ? obj.inicio : null };
  } catch { return criarGrupo(); }
}
