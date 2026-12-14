export declare const HISTORICO_KEY: "terra-historico-treinos";
export declare function civilDate(entry: { date?: unknown; completedAt?: unknown }): string | null;

export type CloudDocument = { key: string; value: unknown; raw: boolean };
export type CloudHistoricoRow = {
  id: string;
  practitioner_id: string | null;
  practitioner_name: string;
  workout_id: string;
  workout_name: string;
  letter: string;
  completed_date: string;
  completed_at: string;
  entry: Record<string, unknown>;
};
export type CloudImage = { path: string; mime: string; base64: string; sha256?: string };
export type CloudImportPlan = { docs: CloudDocument[]; history: CloudHistoricoRow[]; images: CloudImage[]; warnings: string[] };
export type CloudImportSummary = { documentos: number; documentosTextoPuro: string[]; historico: number; imagens: number; avisos: string[] };
export type CloudImportResult = { inseridos: number; atualizados: number; jaExistiam: string[]; historico: number; imagens: number };

export interface CloudImportWriter {
  existingVersions(): Promise<Map<string, number>>;
  insertDocument(doc: CloudDocument): Promise<void>;
  updateDocument(doc: CloudDocument, expectedVersion: number): Promise<void>;
  upsertHistory(rows: CloudHistoricoRow[]): Promise<void>;
  uploadImage(img: CloudImage): Promise<void>;
  counts?(): Promise<{ documentos: number; historico: number }>;
}

export declare function toJsonbValue(raw: string): { value: unknown; raw: boolean };
export declare function especialImagePath(id: string): string;
export declare function especialDocumentsFromDatabase(database: unknown): {
  definitions: Record<string, unknown>[];
  grants: Record<string, unknown>[];
  images: CloudImage[];
  warnings: string[];
};
export declare function planImport(payload: unknown): CloudImportPlan;
export declare function summarize(plan: CloudImportPlan): CloudImportSummary;
export type CloudUploadCheck = { ok: boolean; missingDocs: string[]; missingHistory: string[]; documentos: number; historico: number };
export declare function verifyUpload(plan: CloudImportPlan, inventario: { keys: Set<string>; historyIds: Set<string> }): CloudUploadCheck;
export declare function createRestWriter(options: {
  url: string;
  key: string;
  email: string;
  password: string;
  fetchImpl?: typeof fetch;
}): CloudImportWriter & { login(): Promise<void>; counts(): Promise<{ documentos: number; historico: number }> };
export declare function runImport(
  plan: CloudImportPlan,
  writer: CloudImportWriter,
  options?: { overwrite?: boolean; log?: (message: string) => void },
): Promise<CloudImportResult>;
export declare function documentosComNomesNovos(documents: Array<{ key: string; value: string }>, warnings?: string[]): Array<{ key: string; value: string }>;
