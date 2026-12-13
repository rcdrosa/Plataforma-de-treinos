"use client";
// Cartão "Nuvem" da aba Segurança dos Dados (só Mestre): mostra se a nuvem está ligada e permite sair.
// Usa as classes que a aba já usa (data-security-card, secondary).
import { useState } from "react";
import { getSupabase } from "../../lib/supabase-client";

export function CloudPanel({ authorized }: { authorized: boolean }) {
  const supabase = getSupabase();
  const [busy, setBusy] = useState(false);
  if (!authorized) return null;

  async function signOut() {
    if (!supabase || busy) return;
    setBusy(true);
    await supabase.auth.signOut();
    // os dados deste computador continuam no navegador; só a sessão da nuvem é encerrada
    window.location.reload();
  }

  return (
    <section className="data-security-card" aria-labelledby="cloud-panel-title">
      <header><span>☁</span><div><h3 id="cloud-panel-title">Nuvem</h3>
        <p>{supabase ? "Ligada: os dados são compartilhados entre os computadores da equipe." : "Desligada (modo local): os dados ficam só neste navegador."}</p>
      </div></header>
      {supabase && <button type="button" className="secondary" onClick={signOut} disabled={busy}>{busy ? "Saindo…" : "Sair da nuvem neste computador"}</button>}
    </section>
  );
}
