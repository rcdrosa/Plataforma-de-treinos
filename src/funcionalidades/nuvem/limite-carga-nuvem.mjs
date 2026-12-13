// Limites de tempo da carga (portão de restauração, portão da nuvem e conquistas especiais).
// Regra: nenhuma etapa de carga fica sem saída. Ao estourar o limite, o app segue com os dados
// deste computador e nada é apagado: o que a nuvem trouxer depois entra pelo caminho normal
// (fila de envio e conflitos por versão).
import { checkEquipeMembership } from "./autenticacao-nuvem.mjs";

/** Quanto uma etapa da nuvem pode esperar antes de o app abrir com os dados locais. */
export const CLOUD_STEP_TIMEOUT_MS = 15_000;
/** Depois de quanto tempo uma tela de carga mostra "Está demorando mais que o normal." e as saídas. */
export const SLOW_STAGE_MS = 12_000;

/**
 * Espera `promise` por até `ms`. Nunca rejeita e nunca fica parada:
 * { ok: true, value } | { ok: false, timedOut: true } | { ok: false, timedOut: false, error }.
 * A promessa original continua rodando; quem chamou decide o que fazer quando ela terminar.
 */
export function withTimeout(promise, ms, timers = { set: (callback, delay) => setTimeout(callback, delay), clear: (timer) => clearTimeout(timer) }) {
  // chamadas soltas (sem "timers." na frente): no navegador, setTimeout chamado como método de outro objeto dá "Illegal invocation"
  const { set, clear } = timers;
  return new Promise((resolve) => {
    let settled = false;
    const timer = set(() => { if (!settled) { settled = true; resolve({ ok: false, timedOut: true }); } }, ms);
    Promise.resolve(promise).then(
      (value) => { if (!settled) { settled = true; clear(timer); resolve({ ok: true, value }); } },
      (error) => { if (!settled) { settled = true; clear(timer); resolve({ ok: false, timedOut: false, error }); } },
    );
  });
}

/** Rejeita (em vez de ficar parada) se a promessa não terminar a tempo: para quem já trata erro. */
export async function rejectAfter(promise, ms, label = "etapa") {
  const result = await withTimeout(promise, ms);
  if (result.ok) return result.value;
  if (result.timedOut) throw Object.assign(new Error(`${label}: sem resposta em ${ms} ms`), { code: "timeout" });
  throw result.error;
}

/** Primeira carga da nuvem com limite. O motor continua tentando em segundo plano. */
export async function hydrateWithLimit(engine, ms = CLOUD_STEP_TIMEOUT_MS) {
  const result = await withTimeout(engine.hydrate(), ms);
  if (result.ok) return result.value;
  if (result.timedOut) return { status: "timeout" };
  return { status: "error", error: result.error };
}

/** Conferência de acesso da equipe com limite. Sem resposta conta como "sem rede": abre com o cache. */
export async function membershipWithLimit(client, ms = CLOUD_STEP_TIMEOUT_MS) {
  const result = await withTimeout(checkEquipeMembership(client), ms);
  if (result.ok) return result.value;
  if (result.timedOut) return { ok: false, reason: "network", timedOut: true };
  return { ok: false, reason: "error" };
}

/** Uma conexão IndexedDB aberta pelo app fecha quando outra aba pede uma versão nova do banco. */
export { closeOnVersionChange } from "../gamificacao/conquistas-especiais.mjs";
