import type { SupabaseClient } from "@supabase/supabase-js";

export declare const NOT_MEMBRO_EQUIPE_MESSAGE: string;
export declare const OFFLINE_LOGIN_MESSAGE: string;
export declare function isNetworkError(error: unknown): boolean;
export declare function cloudLoginErrorMessage(error: unknown): string;
export declare function checkEquipeMembership(client: SupabaseClient): Promise<{ ok: true } | { ok: false; reason: "network" | "error" | "no-session" | "not-member" }>;
export declare function signInEquipe(client: SupabaseClient, email: string, password: string): Promise<{ ok: true } | { ok: false; message: string }>;
export declare function sairDaContaEquipe(client: SupabaseClient | null, recarregar: () => void): Promise<void>;
