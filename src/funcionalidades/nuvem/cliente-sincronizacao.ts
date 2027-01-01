// Liga o motor de sincronização (src/funcionalidades/nuvem/sincronizacao-nuvem.mjs) ao navegador:
//   - carrega a nuvem ANTES de o app abrir (o portão espera), para a primeira tela já vir com os dados compartilhados;
//   - depois disso, cada gravação feita pelo app (appStorage) entra na fila de envio;
//   - a cada ~30 s, ao voltar para a janela e ao voltar a internet, busca o que outra máquina mudou;
//   - mudança que chega da nuvem é avisada ao app como um evento "storage" (o mesmo de outra aba), sem eco;
//   - a primeira carga e a leitura das conquistas especiais (IndexedDB) têm limite de tempo: ao estourar,
//     o app abre com os dados deste computador, mostra o aviso de nuvem sem resposta e a carga segue sozinha.
import { createCloudSync, ESPECIAL_SYNC_KEY, type CloudHydrateResult, type CloudSyncEngine, type CloudSyncStatus } from "./sincronizacao-nuvem.mjs";
import { createConquistasEspeciaisAdapter, createSupabaseRemote } from "./remoto-nuvem.mjs";
import { collectConquistasEspeciais } from "../backup/exportacao-backup.mjs";
import { createIndexedDbActiveStore } from "../backup/restauracao-backup.mjs";
import { CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT } from "../gamificacao/concessoes-conquistas-especiais.mjs";
import { appStorage, setAppStorageWriteListener } from "../../compartilhado/armazenamento/app-storage";
import { garantirVersaoMinima, marcarVersaoDesatualizada } from "../../compartilhado/armazenamento/versao-minima.mjs";
import { emitStoredState } from "../../compartilhado/armazenamento/armazenamento";
import { CLOUD_STEP_TIMEOUT_MS, hydrateWithLimit, rejectAfter } from "./limite-carga-nuvem.mjs";

export const CLOUD_REFRESH_MS = 30_000;

let engine: CloudSyncEngine | null = null;
let starting: Promise<CloudHydrateResult> | null = null;
let current: CloudSyncStatus = { state: "idle", pending: 0, conflicts: [], savedConflicts: 0, notices: [] };
const listeners = new Set<(status: CloudSyncStatus) => void>();

export function getCloudSyncStatus() {
  return current;
}
export function subscribeCloudSyncStatus(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function startCloudSync(client: any): Promise<CloudHydrateResult> {
  if (starting) return starting;
  let applyingEspecial = false;
  const especial = typeof indexedDB === "undefined" ? null : createConquistasEspeciaisAdapter({
    collect: () => rejectAfter(collectConquistasEspeciais(indexedDB), CLOUD_STEP_TIMEOUT_MS, "conquistas especiais"),
    replace: (state) => createIndexedDbActiveStore(indexedDB).replace(state),
  });
  const created = createCloudSync({
    storage: window.localStorage, // o motor grava direto (sem passar pela fachada) para não gerar eco
    remote: createSupabaseRemote(client),
    special: especial,
    notify(key, oldValue, newValue) {
      if (key === ESPECIAL_SYNC_KEY) {
        applyingEspecial = true;
        try { window.dispatchEvent(new Event(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT)); } finally { applyingEspecial = false; }
        return;
      }
      window.dispatchEvent(new StorageEvent("storage", { key, oldValue, newValue, storageArea: window.localStorage }));
      emitStoredState(key);
    },
    onChange(status) {
      current = status;
      // F2: a nuvem exige uma versão do site mais nova; a aba para de gravar e o portão mostra o aviso
      if (status.state === "outdated") marcarVersaoDesatualizada();
      listeners.forEach((listener) => listener(status));
    },
    log: (message) => console.info(`[nuvem] ${message}`),
  });
  engine = created;
  starting = (async () => {
    // um erro inesperado na carga não pode deixar o app aberto sem a fila de envio ligada
    // e uma nuvem que não responde não pode prender a abertura: depois do limite, segue com o cache
    const result: CloudHydrateResult = await hydrateWithLimit({ hydrate: () => created.hydrate().catch((error: unknown) => ({ status: "error" as const, error })) }, CLOUD_STEP_TIMEOUT_MS);
    if (result.status === "timeout") {
      console.info(`[nuvem] a nuvem não respondeu em ${CLOUD_STEP_TIMEOUT_MS} ms; abrindo com os dados deste computador`);
      // mostra o aviso existente de nuvem sem resposta até o motor informar o estado real
      if (current.state === "idle") { current = { ...current, state: "error" }; listeners.forEach((listener) => listener(current)); }
    }
    setAppStorageWriteListener((key) => created.markDirty(key));
    // F2: o app novo grava a sua versão mínima (sobe pela fila; o envio confere antes a versão da nuvem)
    if (result.status !== "outdated") garantirVersaoMinima(appStorage);
    window.addEventListener(CONCESSOES_CONQUISTA_ESPECIAIS_CHANGED_EVENT, () => { if (!applyingEspecial) created.markSpecialDirty(); });
    const refresh = () => { if (document.visibilityState !== "hidden") void created.refresh(); };
    window.setInterval(refresh, CLOUD_REFRESH_MS);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    // ao fechar ou trocar de aba, tenta mandar o que falta (o que não der fica na fila para a próxima abertura)
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void created.flush(); });
    return result;
  })();
  return starting;
}

/** Item 1.3: a tela das alterações guardadas mudou a fila; a barra relê o estado do motor (quantos itens sobraram). */
export function atualizarStatusNuvem() {
  if (!engine) return;
  current = engine.status();
  listeners.forEach((listener) => listener(current));
}

/** Para o envio inicial (etapa 4): depois de enviar, o motor passa a sincronizar normalmente. */
export function cloudSyncEngine() {
  return engine;
}
