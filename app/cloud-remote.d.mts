import type { CloudRemote, CloudEspecialAdapter } from "./cloud-sync.mjs";
import type { CloudImportWriter } from "./cloud-import.mjs";

export declare const ESPECIAL_BUCKET: "special-achievements";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function createSupabaseRemote(client: any): CloudRemote;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function createSupabaseImportWriter(client: any, options?: { overwrite?: boolean }): CloudImportWriter & {
  inventory(): Promise<{ keys: Set<string>; historyIds: Set<string> }>;
};
export declare function createConquistasEspeciaisAdapter(options: {
  collect: () => Promise<unknown>;
  replace: (state: { definitions: unknown[]; grants: unknown[] }) => Promise<void>;
  cryptoApi?: Crypto;
}): CloudEspecialAdapter;
