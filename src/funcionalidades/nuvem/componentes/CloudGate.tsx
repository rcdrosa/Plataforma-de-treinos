"use client";
// Portão da nuvem: fica depois do portão de restauração (Home) e antes do app.
// Sem configuração do Supabase, deixa o app abrir em modo local, igual a antes.
// Com configuração: pede o login da equipe, confere o acesso (team_members), carrega os dados
// da nuvem para o cache local e só então abre o app. Depois, mostra um aviso no topo apenas
// quando algo não está sincronizado (sem internet, conflito, nuvem vazia) e, no Item 3 (D2), «Enviando para a nuvem…»
// enquanto há algo na fila de envio e «Salvo na nuvem» por alguns segundos depois.
// Usa apenas classes que já existiam (restoration-maintenance, inline-practitioner-form, primary,
// field-error, restoration-gate-message, secondary).
// Nenhuma etapa fica sem saída: a conferência de acesso e a carga têm limite de tempo (cloud-load-guard),
// e depois de 12 s a tela de carga oferece "Tentar de novo" e "Abrir com os dados deste computador".
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { signInEquipe } from "../autenticacao-nuvem.mjs";
import { membershipWithLimit } from "../limite-carga-nuvem.mjs";
import { AVISO_ALTERACOES_GUARDADAS, syncStatusMessage } from "../sincronizacao-nuvem.mjs";
import { useItensNaTela, usePodeVerAviso } from "../aviso-guardadas";
import { cloudSyncEngine, getCloudSyncStatus, startCloudSync, subscribeCloudSyncStatus } from "../cliente-sincronizacao";
import { getSupabase } from "../cliente-supabase";
import { SlowLoadingActions } from "./SlowLoadingActions";
import { RelatarErro } from "../../relatos/componentes/RelatarErro";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import {
  assinarVersaoDesatualizada, conferirVersaoMinimaGuardada, exigeVersaoMaior, garantirVersaoMinima, marcarVersaoDesatualizada, VERSAO_MINIMA_KEY, versaoDesatualizadaAgora,
} from "../../../compartilhado/armazenamento/versao-minima.mjs";

type Stage = "checking" | "login" | "syncing" | "ready";

// Registro de campo: cada etapa da abertura informa quanto demorou (aparece no console do navegador).
function logStage(stage: string, startedAt: number) {
  const elapsed = Math.round(performance.now() - startedAt);
  console.info(`[nuvem] etapa ${stage} concluída em ${elapsed} ms`);
}

// Item 3 (M-20261231-01, decisão D2): quanto tempo o «Salvo na nuvem» fica na faixa depois que a fila esvazia (ajustável).
const SALVO_NA_NUVEM_MS = 3000;
const TEXTO_ENVIANDO = "Enviando para a nuvem…";
const TEXTO_SALVO = "Salvo na nuvem";

function CloudSyncNotice() {
  const status = useSyncExternalStore(subscribeCloudSyncStatus, getCloudSyncStatus, getCloudSyncStatus);
  const itensNaTela = useItensNaTela(), podeVerGuardadas = usePodeVerAviso();
  const [dismissed, setDismissed] = useState("");
  const [salvo, setSalvo] = useState(false);
  const enviando = status.state === "pending" && status.pending > 0;
  // só mostra «Salvo» depois de um envio de verdade (a fila tinha algo e esvaziou); uma leitura da nuvem não mostra nada.
  // A passagem é vista a cada aviso do motor (na assinatura, não no corpo do efeito).
  useEffect(() => {
    const atual = getCloudSyncStatus();
    let estavaEnviando = atual.state === "pending" && atual.pending > 0;
    let timer = 0;
    const cancelar = subscribeCloudSyncStatus(() => {
      const s = getCloudSyncStatus();
      if (s.state === "pending" && s.pending > 0) { estavaEnviando = true; window.clearTimeout(timer); setSalvo(false); return; }
      if (s.state === "synced" && estavaEnviando) {
        estavaEnviando = false;
        setSalvo(true);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setSalvo(false), SALVO_NA_NUVEM_MS);
        return;
      }
      if (s.state !== "pending") estavaEnviando = false; // sem internet, conflito, erro: não é «Salvo»
    });
    return () => { cancelar(); window.clearTimeout(timer); };
  }, []);
  // avisos de erro, conflito e alterações guardadas vêm primeiro (e continuam podendo ser ocultados com um clique)
  const recado = syncStatusMessage(status);
  // E2: com a lista aberta (Segurança dos dados), quem avisa é a faixa com a contagem, dentro da tela.
  // Item 7B: o aluno e o treinador não veem este recado (não podem decidir nada ali); os outros recados não mudam
  const aviso = recado === AVISO_ALTERACOES_GUARDADAS && (itensNaTela > 0 || !podeVerGuardadas) ? "" : recado;
  if (aviso && aviso !== dismissed) return <p className="restoration-gate-message" role="status" title="Clique para ocultar" onClick={() => setDismissed(aviso)}>{aviso}</p>;
  if (enviando) return <p className="restoration-gate-message" role="status">{TEXTO_ENVIANDO}</p>;
  if (salvo && status.state === "synced") return <p className="restoration-gate-message" role="status">{TEXTO_SALVO}</p>;
  return null;
}

// Item 3 (modo-base-real): aviso mostrado até o "Entendi" depois que a base foi zerada e os dados antigos deste aparelho
// foram guardados à parte. Usa só classes que já existiam (modal-backdrop, practitioner-removal-modal, primary).
function AvisoBaseZerada() {
  const status = useSyncExternalStore(subscribeCloudSyncStatus, getCloudSyncStatus, getCloudSyncStatus);
  if (!status.avisoZerado) return null;
  return (
    <div className="modal-backdrop">
      <section className="practitioner-removal-modal initial-step" role="alertdialog" aria-modal="true" aria-labelledby="aviso-base-zerada-texto">
        <p id="aviso-base-zerada-texto" className="practitioner-removal-copy">{status.avisoZerado.texto}</p>
        <div className="practitioner-removal-actions"><button type="button" className="primary" onClick={() => { cloudSyncEngine()?.reconhecerZerado(); }}>Entendi</button></div>
      </section>
    </div>
  );
}

// F2: a versão mínima guardada (pela nuvem ou por outra aba com a versão nova) é maior que a deste site.
// Usa só classes que já existiam (restoration-maintenance, critical, primary).
function VersaoDesatualizada() {
  return (
    <main className="restoration-maintenance critical" role="alert">
      <h1>RPG TERRA</h1>
      <p>Esta versão do site está desatualizada. Feche e abra de novo.</p>
      <button className="primary" type="button" onClick={() => window.location.reload()}>Tentar de novo</button>
    </main>
  );
}

export function CloudGate({ children }: { children: ReactNode }) {
  const supabase = getSupabase();
  const [stage, setStage] = useState<Stage>(supabase ? "checking" : "ready");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // F2: sem nuvem, o app novo confere e grava a versão mínima no PRIMEIRO desenho, antes de o app montar (os efeitos
  // do app rodam antes dos deste portão e já gravam). Com nuvem, o cliente grava depois da carga; aqui só confere a
  // versão guardada neste navegador, para "Abrir com os dados deste computador" (nuvem lenta) não abrir um app antigo.
  useState(() => {
    if (typeof window === "undefined") return null;
    if (supabase) conferirVersaoMinimaGuardada(appStorage);
    else garantirVersaoMinima(appStorage);
    return null;
  });
  const desatualizada = useSyncExternalStore(assinarVersaoDesatualizada, versaoDesatualizadaAgora, () => false);

  // Com ou sem nuvem: outra aba deste navegador que gravar uma versão maior desliga esta.
  useEffect(() => {
    const outraAba = (event: StorageEvent) => {
      if (event.key === VERSAO_MINIMA_KEY && exigeVersaoMaior(event.newValue)) marcarVersaoDesatualizada();
    };
    window.addEventListener("storage", outraAba);
    return () => window.removeEventListener("storage", outraAba);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    void (async () => {
      const startedAt = performance.now();
      const membro = await membershipWithLimit(supabase);
      logStage("checking", startedAt);
      if (!mounted) return;
      // sessão salva + sem rede: abre com o cache; o que for gravado fica na fila até a internet voltar
      if (membro.ok || membro.reason === "network") { setStage("syncing"); return; }
      if (membro.reason === "not-member") await supabase.auth.signOut();
      if (!mounted) return;
      setStage("login");
    })();
    return () => { mounted = false; };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || stage !== "syncing") return;
    let mounted = true;
    // qualquer resultado (ok, offline, erro, nuvem vazia) abre o app com os dados deste computador
    const startedAt = performance.now();
    void startCloudSync(supabase)
      .then(() => logStage("syncing", startedAt))
      .catch((error: unknown) => console.error("[nuvem] a carga inicial falhou; o app abre com os dados deste computador", error))
      .then(() => { if (mounted) { setStage("ready"); logStage("ready", startedAt); } });
    return () => { mounted = false; };
  }, [supabase, stage]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setMessage("");
    const result = await signInEquipe(supabase, email, password);
    setPassword("");
    setBusy(false);
    if (result.ok) setStage("syncing");
    else setMessage(result.message);
  }

  // "Abrir com os dados deste computador": segue ao app; a carga e a fila de envio continuam em segundo plano
  const openLocal = () => {
    if (supabase) void startCloudSync(supabase).catch((error: unknown) => console.error("[nuvem] a carga em segundo plano falhou", error));
    setStage("ready");
  };
  const retry = () => window.location.reload();

  if (desatualizada) return <VersaoDesatualizada />;
  if (stage === "ready") return <>{supabase && <CloudSyncNotice />}{supabase && <AvisoBaseZerada />}{children}<RelatarErro /></>;
  if (stage === "checking") return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Conectando à nuvem…</p><SlowLoadingActions key="checking" onRetry={retry} onLocal={openLocal} /></main>;
  if (stage === "syncing") return <main className="restoration-maintenance" role="status"><h1>RPG TERRA</h1><p>Carregando os dados da equipe…</p><SlowLoadingActions key="syncing" onRetry={retry} onLocal={openLocal} /></main>;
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
