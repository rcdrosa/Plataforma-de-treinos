"use client";
// Portão da nuvem: fica depois do portão de restauração (Home) e antes do app.
// Sem configuração do Supabase, deixa o app abrir em modo local, igual a antes.
// Com configuração: pede o login da equipe, confere o acesso (team_members) e só então abre o app.
// Usa apenas classes que já existiam (restoration-maintenance, inline-practitioner-form, primary, field-error).
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { checkTeamMembership, signInTeam } from "../../app/cloud-auth.mjs";
import { getSupabase } from "../../lib/supabase-client";

type Stage = "checking" | "login" | "ready";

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
      if (member.ok) { setStage("ready"); return; }
      if (member.reason === "network") { setStage("ready"); return; } // sessão salva + sem rede: abre com o cache
      if (member.reason === "not-member") await supabase.auth.signOut();
      if (!mounted) return;
      setStage("login");
    })();
    return () => { mounted = false; };
  }, [supabase]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage("");
    const result = await signInTeam(supabase, email, password);
    setPassword("");
    setBusy(false);
    if (result.ok) setStage("ready");
    else setMessage(result.message);
  }

  if (stage === "ready") return <>{children}</>;
  if (stage === "checking") return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Conectando à nuvem…</p></main>;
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
