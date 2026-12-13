// Cliente do Supabase do navegador.
//
// Lê a URL e a chave PUBLICÁVEL de variáveis públicas do build (o vinext só embute no navegador
// as que começam com NEXT_PUBLIC_). Sem elas, o app abre em MODO LOCAL, igual a antes da nuvem.
// Nunca usa chave de administrador: se alguém configurar uma por engano, o cliente se recusa a nascer.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type CloudConfig = { url: string; publishableKey: string };

// Acesso protegido: no navegador, `process` só existe porque o build troca estas expressões
// exatas pelos valores. Sem a variável, a expressão fica como está e cairia num erro.
function publicEnv(): { url?: string; key?: string } {
  try {
    return {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL,
      key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    };
  } catch {
    return {};
  }
}

/** A chave do site precisa ser a publicável (sb_publishable_…) ou a "anon" antiga (JWT com role anon). */
export function isBrowserSafeKey(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  if (key.startsWith("sb_secret_")) return false;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload?.role === "anon";
  } catch {
    return false;
  }
}

export function cloudConfig(): CloudConfig | null {
  const { url, key } = publicEnv();
  if (!url || !key) return null;
  if (!isBrowserSafeKey(key)) {
    console.error("RPG TERRA: a chave configurada não é a publicável. A nuvem foi desligada por segurança.");
    return null;
  }
  return { url: url.replace(/\/$/, ""), publishableKey: key };
}

let client: SupabaseClient | null = null;

/** Cliente único do navegador (sessão persistente do próprio supabase-js). Null em modo local. */
export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  const config = cloudConfig();
  if (!config || typeof window === "undefined") return null;
  client = createClient(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}
