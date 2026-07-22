import { createClient } from "npm:@supabase/supabase-js@2.52.1";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-terra-test-failure",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export function publicClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function derivePassword(profileId: string, version: number, pin: string) {
  const pepper = Deno.env.get("TERRA_PIN_PEPPER");
  if (!pepper || pepper.length < 32) throw new Error("PIN pepper is not configured");
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(`${profileId}:${version}:${pin}`),
  );
  return `Terra!${Array.from(new Uint8Array(signed), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function sourceAddress(request: Request) {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  if (url.includes("kong:8000") || url.includes("127.0.0.1")) {
    return request.headers.get("cf-connecting-ip") ?? "local-unknown";
  }
  // Use the value appended closest to the hosted gateway, never the
  // client-controlled first X-Forwarded-For entry. Deployment must verify the
  // gateway contract before enabling real users; aggregate profile limits do
  // not depend exclusively on this value.
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "hosted-unknown";
}

export function testFailureStage(request: Request) {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  if (!url.includes("kong:8000") && !url.includes("127.0.0.1")) return "";
  return request.headers.get("x-terra-test-failure") ?? "";
}

export function randomSecret(bytes = 32) {
  const value = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(value, byte => byte.toString(16).padStart(2, "0")).join("");
}
