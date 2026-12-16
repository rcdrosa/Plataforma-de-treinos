// Porta única de gravação do app no localStorage.
// Lê e grava exatamente como antes (mesmas chaves, mesmos textos, na hora). A única diferença:
// depois de cada gravação ela avisa quem estiver ouvindo (o motor da nuvem, quando ligado),
// para que a mudança seja enviada ao Supabase em segundo plano.
// Regra do projeto: o app não grava em window.localStorage diretamente; usa appStorage.
// F2 (versão mínima): numa aba com versão do site desatualizada (versao-minima.mjs) nada é gravado nem removido.
import { versaoDesatualizadaAgora } from "./versao-minima.mjs";

type WriteListener = (key: string) => void;

let writeListener: WriteListener | null = null;

/** O portão da nuvem liga o ouvinte depois de carregar os dados; sem nuvem fica desligado. */
export function setAppStorageWriteListener(listener: WriteListener | null) {
  writeListener = listener;
}

/** Verdadeiro quando as gravações estão indo para a nuvem (o portão ligou a sincronização). */
export function appStorageSyncedToCloud() {
  return writeListener !== null;
}

function local(): Storage {
  return window.localStorage;
}

function afterWrite(key: string) {
  try {
    writeListener?.(key);
  } catch {
    // a sincronização nunca impede uma gravação local
  }
}

export const appStorage: Storage = {
  get length() {
    return local().length;
  },
  key(index: number) {
    return local().key(index);
  },
  getItem(key: string) {
    return local().getItem(key);
  },
  setItem(key: string, value: string) {
    if (versaoDesatualizadaAgora()) return;
    local().setItem(key, value);
    afterWrite(String(key));
  },
  removeItem(key: string) {
    if (versaoDesatualizadaAgora()) return;
    local().removeItem(key);
    afterWrite(String(key));
  },
  clear() {
    // apagar tudo de uma vez nunca é usado pelo app e apagaria dados reais dos praticantes
    throw new Error("appStorage.clear() não é permitido.");
  },
};
