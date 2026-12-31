// Login da equipe no Supabase: mensagens em português e conferência de acesso (team_members).
// Puro: recebe o cliente do supabase-js (ou um falso nos testes).

export const NOT_MEMBRO_EQUIPE_MESSAGE = "Esta conta entrou, mas não tem acesso ao RPG TERRA. Peça ao Ricardo para incluí-la na equipe.";
export const OFFLINE_LOGIN_MESSAGE = "Sem conexão com a internet. Confira a rede e tente de novo.";

export function isNetworkError(error) {
  if (!error) return false;
  if (error.name === "AuthRetryableFetchError" || error.status === 0) return true;
  const text = `${error.name || ""} ${error.message || ""}`;
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|ECONNREFUSED|ENOTFOUND|ETIMEDOUT/i.test(text);
}

export function cloudLoginErrorMessage(error) {
  if (!error) return "";
  if (isNetworkError(error)) return OFFLINE_LOGIN_MESSAGE;
  if (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message || "")) return "E-mail ou senha incorretos.";
  if (error.code === "email_not_confirmed") return "Este e-mail ainda não foi confirmado no Supabase.";
  if (error.status === 429 || /rate limit/i.test(error.code || "")) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  return "Não foi possível entrar agora. Tente de novo em instantes.";
}

/** Confere se o usuário logado está em team_members (lendo a própria linha; o RLS só mostra a dele). */
export async function checkEquipeMembership(client) {
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) return { ok: false, reason: isNetworkError(sessionError) ? "network" : "error" };
  const userId = sessionData?.session?.user?.id;
  if (!userId) return { ok: false, reason: "no-session" };
  const { data, error } = await client.from("team_members").select("user_id").eq("user_id", userId).limit(1);
  if (error) return { ok: false, reason: isNetworkError(error) ? "network" : "error" };
  return Array.isArray(data) && data.length === 1 ? { ok: true } : { ok: false, reason: "not-member" };
}

/** Entra com e-mail e senha da equipe. A senha não é guardada aqui: vai direto ao supabase-js. */
export async function signInEquipe(client, email, password) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || !password) return { ok: false, message: "Digite o e-mail e a senha da equipe." };
  const { error } = await client.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) return { ok: false, message: cloudLoginErrorMessage(error) };
  const membro = await checkEquipeMembership(client);
  if (membro.ok) return { ok: true };
  if (membro.reason === "not-member") {
    await client.auth.signOut();
    return { ok: false, message: NOT_MEMBRO_EQUIPE_MESSAGE };
  }
  return { ok: false, message: membro.reason === "network" ? OFFLINE_LOGIN_MESSAGE : "Não foi possível conferir o acesso agora. Tente de novo." };
}

/**
 * C1 (M-20261230-02): «Sair da conta» no menu dos módulos. Encerra a sessão da equipe SÓ NESTE computador (escopo
 * local: a sessão sai daqui antes do pedido ao servidor, então funciona sem internet; os outros computadores continuam
 * entrados). Os dados guardados neste navegador ficam, como no «Sair da nuvem neste computador» do cartão Nuvem; o
 * que ainda não subiu continua na fila e sobe no próximo login. Depois recarrega a página (volta o login da equipe).
 */
export async function sairDaContaEquipe(client, recarregar) {
  try { await client?.auth?.signOut({ scope: "local" }); }
  catch { /* a sessão local já tinha saído antes do pedido ao servidor */ }
  finally { recarregar(); }
}
