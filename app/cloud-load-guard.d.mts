import type { SupabaseClient } from "@supabase/supabase-js";

export declare const CLOUD_STEP_TIMEOUT_MS: number;
export declare const SLOW_STAGE_MS: number;
export type TimeoutResult<T> = { ok: true; value: T } | { ok: false; timedOut: true } | { ok: false; timedOut: false; error: unknown };
export declare function withTimeout<T>(promise: Promise<T> | T, ms: number, timers?: { set: (callback: () => void, ms: number) => unknown; clear: (timer: unknown) => void }): Promise<TimeoutResult<T>>;
export declare function rejectAfter<T>(promise: Promise<T>, ms: number, label?: string): Promise<T>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export declare function hydrateWithLimit(engine: { hydrate(): Promise<any> }, ms?: number): Promise<any>;
export declare function membershipWithLimit(client: SupabaseClient, ms?: number): Promise<{ ok: true } | { ok: false; reason: "network" | "error" | "no-session" | "not-member"; timedOut?: boolean }>;
export declare function closeOnVersionChange<T>(db: T): T;
