export declare const HISTORY_KEY: "rpg-terra-workout-history";
export declare const SYNC_QUEUE_KEY: "rpg-terra-sync-queue-v1";
export declare const SYNC_BASE_KEY: "rpg-terra-sync-base-v1";
export declare const LOCAL_BEFORE_CLOUD_KEY: "rpg-terra-local-before-cloud-v1";
export declare const SPECIAL_DEFINITIONS_KEY: "special-achievements/definitions";
export declare const SPECIAL_GRANTS_KEY: "special-achievements/grants";
export declare const SPECIAL_SYNC_KEY: "special-achievements";
export declare const SYNCED_DOCUMENT_KEYS: readonly string[];
export declare function isSyncedKey(key: string): boolean;
export declare function stableStringify(value: unknown): string;
export declare function valueHash(value: unknown): string;
export declare function documentHash(raw: string | null | undefined): string | null;
export declare function rawFromCloudValue(value: unknown): string;
export declare function isNetworkFailure(error: unknown): boolean;
export declare function isAuthFailure(error: unknown): boolean;

export type CloudSyncState = "idle" | "synced" | "pending" | "offline" | "auth" | "conflict" | "initial-upload" | "error";
export type CloudSyncStatus = { state: CloudSyncState; pending: number; conflicts: string[]; savedConflicts: number; notices: string[] };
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
export interface CloudSpecialAdapter {
  snapshot(): Promise<{ definitions: unknown[]; grants: unknown[]; images: { path: string; mime: string; base64: string; sha256?: string }[]; hash: string }>;
  apply(state: { definitions: unknown; grants: unknown }, loadImage: (path: string) => Promise<Uint8Array>): Promise<void>;
}
export type CloudHydrateResult =
  | { status: "ok"; notices: string[] }
  | { status: "needs-initial-upload" }
  | { status: "timeout" }
  | { status: "offline" | "error"; error: unknown };

export interface CloudSyncEngine {
  hydrate(): Promise<CloudHydrateResult>;
  refresh(): Promise<void>;
  flush(): Promise<void>;
  markDirty(key: string): void;
  markSpecialDirty(): void;
  status(): CloudSyncStatus;
  afterInitialUpload(): Promise<CloudHydrateResult>;
  isApplyingRemote(): boolean;
}
export declare function createCloudSync(options: {
  storage: Storage;
  remote: CloudRemote;
  special?: CloudSpecialAdapter | null;
  notify?: (key: string, oldValue: string | null, newValue: string | null) => void;
  onChange?: (status: CloudSyncStatus) => void;
  debounceMs?: number;
  timers?: { set: (callback: () => void, ms: number) => unknown; clear: (handle: unknown) => void };
  log?: (message: string) => void;
}): CloudSyncEngine;
