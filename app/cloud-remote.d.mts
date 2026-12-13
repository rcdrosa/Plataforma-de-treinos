import type { CloudRemote, CloudSpecialAdapter } from "./cloud-sync.mjs";

export declare const SPECIAL_BUCKET: "special-achievements";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function createSupabaseRemote(client: any): CloudRemote;
export declare function createSpecialAchievementsAdapter(options: {
  collect: () => Promise<unknown>;
  replace: (state: { definitions: unknown[]; grants: unknown[] }) => Promise<void>;
  cryptoApi?: Crypto;
}): CloudSpecialAdapter;
