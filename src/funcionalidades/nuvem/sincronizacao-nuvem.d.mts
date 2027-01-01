export declare const HISTORICO_KEY: "terra-historico-treinos";
export declare const SYNC_QUEUE_KEY: "terra-nuvem-fila-v1";
export declare const SYNC_BASE_KEY: "terra-nuvem-base-v1";
export declare const SYNC_BASE_VALORES_KEY: "terra-nuvem-base-valores-v1";
export declare const LIMITE_BASE_VALORES: number;
export declare const AVISO_ALTERACOES_GUARDADAS: string;
export declare const LOCAL_BEFORE_CLOUD_KEY: "terra-local-antes-da-nuvem-v1";
export declare const ESPECIAL_DEFINITIONS_KEY: "special-achievements/definitions";
export declare const CONCESSOES_ESPECIAIS_KEY: "special-achievements/grants";
export declare const ESPECIAL_SYNC_KEY: "special-achievements";
export declare const SYNCED_DOCUMENT_KEYS: readonly string[];
export declare function isSyncedKey(key: string): boolean;
export declare function stableStringify(value: unknown): string;
export declare function valueHash(value: unknown): string;
export declare function documentHash(raw: string | null | undefined): string | null;
export declare function rawFromCloudValue(value: unknown): string;
export declare function isNetworkFailure(error: unknown): boolean;
export declare function isAuthFailure(error: unknown): boolean;

export type CloudSyncState = "idle" | "synced" | "pending" | "offline" | "auth" | "conflict" | "initial-upload" | "error" | "outdated";
export type CloudAvisoZerado = { epoca: string; zeradoEm: string; texto: string };
export type CloudSyncStatus = { state: CloudSyncState; pending: number; conflicts: string[]; savedConflicts: number; notices: string[]; avisoZerado?: CloudAvisoZerado | null; restaurados?: number };
export declare const SYNC_MESSAGES: Readonly<Record<"offline" | "auth" | "error" | "initial-upload" | "conflict", string>>;
export declare function syncStatusMessage(status: CloudSyncStatus | null | undefined): string;
export type CloudRemoteDocument = { key: string; value: unknown; version: number };
export type CloudWriteResult = { version: number; conflict?: undefined } | { conflict: true; version?: undefined };

export interface CloudRemote {
  listDocuments(): Promise<CloudRemoteDocument[]>;
  listVersions(): Promise<{ key: string; version: number }[]>;
  getDocument(key: string): Promise<CloudRemoteDocument | null>;
  insertDocument(key: string, value: unknown): Promise<CloudWriteResult>;
  updateDocument(key: string, value: unknown, version: number): Promise<CloudWriteResult>;
  listHistory(options: { since: string | null }): Promise<Record<string, unknown>[]>;
  upsertHistory(rows: Record<string, unknown>[]): Promise<void>;
  softDeleteHistory(ids: string[]): Promise<void>;
  uploadImage(path: string, base64: string, mime: string): Promise<void>;
  downloadImage(path: string): Promise<Uint8Array>;
}
export interface CloudEspecialAdapter {
  snapshot(): Promise<{ definitions: unknown[]; grants: unknown[]; images: { path: string; mime: string; base64: string; sha256?: string }[]; hash: string }>;
  apply(state: { definitions: unknown; grants: unknown }, loadImage: (path: string) => Promise<Uint8Array>): Promise<void>;
}
export type CloudHydrateResult =
  | { status: "ok"; notices: string[] }
  | { status: "needs-initial-upload" }
  | { status: "timeout" }
  | { status: "outdated" }
  | { status: "offline" | "error"; error: unknown };

export interface CloudSyncEngine {
  hydrate(): Promise<CloudHydrateResult>;
  refresh(): Promise<void>;
  flush(): Promise<void>;
  markDirty(key: string): void;
  markSpecialDirty(): void;
  /** Botão "Entendi" do aviso "A base de dados foi zerada…". */
  reconhecerZerado(): CloudSyncStatus;
  status(): CloudSyncStatus;
  afterInitialUpload(): Promise<CloudHydrateResult>;
  isApplyingRemote(): boolean;
  /** C17: restauração com a nuvem ligada (ver sincronizacao-nuvem.mjs). */
  pausarParaRestauracao(): Promise<void>;
  cancelarPausaDeRestauracao(): void;
  manterNuvemAposRestauracao(): void;
  enviarDadosRestaurados(): Promise<CloudSyncStatus>;
  /** F4: envia a fila agora e diz se esta chave chegou à nuvem sem conflito. */
  confirmarEnvio(key: string): Promise<{ ok: true } | { ok: false; motivo: "conflito" | "sem-resposta" }>;
}
export declare const AVISO_NUVEM_VENCE: string;
export declare function createCloudSync(options: {
  storage: Storage;
  remote: CloudRemote;
  special?: CloudEspecialAdapter | null;
  notify?: (key: string, oldValue: string | null, newValue: string | null) => void;
  onChange?: (status: CloudSyncStatus) => void;
  debounceMs?: number;
  timers?: { set: (callback: () => void, ms: number) => unknown; clear: (handle: unknown) => void };
  log?: (message: string) => void;
  /** F2: versão do formato dos dados deste app (padrão: VERSAO_DADOS_APP). */
  versaoApp?: number;
}): CloudSyncEngine;
