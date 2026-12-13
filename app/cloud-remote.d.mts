import type { CloudRemote, CloudSpecialAdapter } from "./cloud-sync.mjs";
import type { CloudImportWriter } from "./cloud-import.mjs";

export declare const SPECIAL_BUCKET: "special-achievements";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function createSupabaseRemote(client: any): CloudRemote;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function createSupabaseImportWriter(client: any, options?: { overwrite?: boolean }): CloudImportWriter & {
  inventory(): Promise<{ keys: Set<string>; historyIds: Set<string> }>;
};
export declare function createSpecialAchievementsAdapter(options: {
  collect: () => Promise<unknown>;
  replace: (state: { definitions: unknown[]; grants: unknown[] }) => Promise<void>;
  cryptoApi?: Crypto;
}): CloudSpecialAdapter;
