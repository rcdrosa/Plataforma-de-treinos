import type { CloudImportPlan, CloudImportResult, CloudImportSummary, CloudImportWriter, CloudUploadCheck } from "./importacao-nuvem.mjs";

export declare const CLOUD_UPLOAD_CONFIRMATION: string;
export type CloudUploadWriter = CloudImportWriter & { inventory(): Promise<{ keys: Set<string>; historyIds: Set<string> }> };
export type PreparedCloudUpload = { plan: CloudImportPlan; summary: CloudImportSummary; alreadyInCloud: string[]; cloudDocuments: number };
export declare function prepareCloudUpload(options: { storage: Storage; indexedDB: IDBFactory; writer: CloudUploadWriter; cryptoApi?: Crypto }): Promise<PreparedCloudUpload>;
export declare function executeCloudUpload(
  prepared: PreparedCloudUpload,
  options: { confirmed: boolean; overwrite?: boolean; writer: CloudUploadWriter; log?: (message: string) => void },
): Promise<{ applied: false; reason: "confirmation-required" | "not-prepared" } | { applied: true; result: CloudImportResult; check: CloudUploadCheck }>;
