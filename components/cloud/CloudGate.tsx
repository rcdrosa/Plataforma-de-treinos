"use client";
// Portão da nuvem: fica depois do portão de restauração (Home) e antes do app.
// Sem configuração do Supabase, deixa o app abrir em modo local, igual a antes.
// Com configuração: pede o login da equipe, confere o acesso (team_members), carrega os dados
// da nuvem para o cache local e só então abre o app. Depois, mostra um aviso no topo apenas
// quando algo não está sincronizado (sem internet, conflito, nuvem vazia).
// Usa apenas classes que já existiam (restoration-maintenance, inline-practitioner-form, primary,
// field-error, restoration-gate-message).
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { checkTeamMembership, signInTeam } from "../../app/cloud-auth.mjs";
import { syncStatusMessage } from "../../app/cloud-sync.mjs";
import { getCloudSyncStatus, startCloudSync, subscribeCloudSyncStatus } from "../../lib/cloud-sync-client";
import { getSupabase } from "../../lib/supabase-client";

type Stage = "checking" | "login" | "syncing" | "ready";

function CloudSyncNotice() {
  const status = useSyncExternalStore(subscribeCloudSyncStatus, getCloudSyncStatus, getCloudSyncStatus);
  const [dismissed, setDismissed] = useState("");
  const text = syncStatusMessage(status);
  if (!text || text === dismissed) return null;
  return <p className="restoration-gate-message" role="status" title="Clique para ocultar" onClick={() => setDismissed(text)}>{text}</p>;
}

export function CloudGate({ children }: { children: ReactNode }) {
  const supabase = getSupabase();
  const [stage, setStage] = useState<Stage>(supabase ? "checking" : "ready");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    void (async () => {
      const member = await checkTeamMembership(supabase);
      if (!mounted) return;
      // sessão salva + sem rede: abre com o cache; o que for gravado fica na fila até a internet voltar
      if (member.ok || member.reason === "network") { setStage("syncing"); return; }
      if (member.reason === "not-member") await supabase.auth.signOut();
      if (!mounted) return;
      setStage("login");
    })();
    return () => { mounted = false; };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || stage !== "syncing") return;
    let mounted = true;
    // qualquer resultado (ok, offline, erro, nuvem vazia) abre o app com os dados deste computador
    void startCloudSync(supabase).catch(() => undefined).then(() => { if (mounted) setStage("ready"); });
    return () => { mounted = false; };
  }, [supabase, stage]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage("");
    const result = await signInTeam(supabase, email, password);
    setPassword("");
    setBusy(false);
    if (result.ok) setStage("syncing");
    else setMessage(result.message);
  }

  if (stage === "ready") return <>{supabase && <CloudSyncNotice />}{children}</>;
  if (stage === "checking") return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Conectando à nuvem…</p></main>;
  if (stage === "syncing") return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Carregando os dados da equipe…</p></main>;
  return (
    <main className="restoration-maintenance">
      <h1>RPG TERRA</h1>
      <p>Entre com o login da equipe para abrir os dados compartilhados.</p>
      <form className="inline-practitioner-form" onSubmit={submit} aria-label="Login da equipe">
        <label>E-mail<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} required /></label>
        <label>Senha<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} required /></label>
        {message && <p className="field-error" role="alert">{message}</p>}
        <button className="primary" type="submit" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </main>
  );
}
