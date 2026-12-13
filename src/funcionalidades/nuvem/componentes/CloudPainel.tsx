"use client";
// Cartão "Nuvem" da aba Segurança dos Dados (só Mestre): mostra se a nuvem está ligada, permite
// enviar os dados deste computador para a nuvem (envio inicial) e sair.
// O envio usa o mesmo caminho do backup: lê sem gravar, mostra o resumo, pede confirmação
// explícita, envia sem trocar o que já está na nuvem (a não ser que o Mestre marque) e confere.
// Usa as classes que a aba já usa (data-security-card, data-security-result, data-security-error,
// checkbox-field, backup-verification-actions, primary, secondary).
import { useState, useSyncExternalStore } from "react";
import { backupExportErrorMessage } from "../../backup/exportacao-backup.mjs";
import { createSupabaseImportWriter } from "../remoto-nuvem.mjs";
import { isAuthFailure } from "../sincronizacao-nuvem.mjs";
import { CLOUD_UPLOAD_CONFIRMATION, executeCloudUpload, prepareCloudUpload, type PreparedCloudUpload } from "../envio-nuvem.mjs";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { cloudSyncEngine, getCloudSyncStatus, subscribeCloudSyncStatus } from "../cliente-sincronizacao";
import { getSupabase } from "../cliente-supabase";

type UploadOutcome = { message: string; ok: boolean };

function uploadErrorMessage(error: unknown) {
  // leitura dos dados daqui (mesma do backup): usa as mensagens do backup
  if ((error as Error)?.name === "BackupExportError") return backupExportErrorMessage(error).replace("Nenhum arquivo foi criado.", "Nada foi enviado.");
  const text = String((error as Error)?.message || error || "");
  if ((error as { offline?: boolean })?.offline || /failed to fetch|network|offline/i.test(text)) return "Sem conexão com a nuvem. Nada foi trocado; tente de novo com internet.";
  if ((error as { code?: string })?.code === "42501" || /row-level security|permission denied/i.test(text)) return "A nuvem recusou o envio: este login não está liberado na equipe. Nada foi trocado.";
  if (isAuthFailure(error)) return "A sessão da nuvem expirou. Recarregue a página, entre de novo com o login da equipe e repita o envio. Nada deste computador foi alterado.";
  if ((error as { code?: string })?.code === "40001" || /version_conflict|outra pessoa salvou/i.test(text)) return "Outra pessoa salvou na nuvem durante o envio. Nada foi trocado; clique em preparar o envio de novo.";
  return `O envio parou: ${text.slice(0, 200)}. O que já foi enviado continua na nuvem e nada deste computador foi alterado.`;
}

export function CloudPainel({ authorized }: { authorized: boolean }) {
  const supabase = getSupabase();
  const status = useSyncExternalStore(subscribeCloudSyncStatus, getCloudSyncStatus, getCloudSyncStatus);
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<PreparedCloudUpload | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [progress, setProgress] = useState("");
  const [outcome, setOutcome] = useState<UploadOutcome | null>(null);
  if (!authorized) return null;

  async function signOut() {
    if (!supabase || busy) return;
    setBusy(true);
    await supabase.auth.signOut();
    // os dados deste computador continuam no navegador; só a sessão da nuvem é encerrada
    window.location.reload();
  }

  async function prepare() {
    if (!supabase || busy) return;
    setBusy(true);
    setOutcome(null);
    setConfirmed(false);
    setOverwrite(false);
    try {
      setPrepared(await prepareCloudUpload({ storage: appStorage, indexedDB: window.indexedDB, writer: createSupabaseImportWriter(supabase) }));
    } catch (error) {
      setPrepared(null);
      setOutcome({ ok: false, message: uploadErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!supabase || !prepared || busy || !confirmed) return;
    setBusy(true);
    setOutcome(null);
    setProgress("Enviando…");
    try {
      const sent = await executeCloudUpload(prepared, { confirmed, overwrite, writer: createSupabaseImportWriter(supabase, { overwrite }), log: setProgress });
      if (!sent.applied) { setOutcome({ ok: false, message: "A confirmação é obrigatória." }); return; }
      const { result, check } = sent;
      const kept = result.jaExistiam.length ? ` ${result.jaExistiam.length} documento(s) que já estavam na nuvem foram mantidos como estavam.` : "";
      if (check.ok) {
        setOutcome({ ok: true, message: `Envio concluído e conferido na nuvem: ${check.documentos} documento(s), ${check.historico} registro(s) de treino e ${result.imagens} imagem(ns).${kept}` });
        setPrepared(null);
        await cloudSyncEngine()?.afterInitialUpload();
      } else {
        setOutcome({ ok: false, message: `O envio terminou, mas a conferência não encontrou na nuvem: ${check.missingDocs.length} documento(s) e ${check.missingHistory.length} registro(s) de treino. Nada deste computador foi alterado; tente enviar de novo.` });
      }
    } catch (error) {
      setOutcome({ ok: false, message: uploadErrorMessage(error) });
    } finally {
      setProgress("");
      setBusy(false);
    }
  }

  const summary = prepared?.summary;
  return (
    <section className="data-security-card" aria-labelledby="cloud-panel-title">
      <header><span>☁</span><div><h3 id="cloud-panel-title">Nuvem</h3>
        <p>{supabase ? "Ligada: os dados são compartilhados entre os computadores da equipe." : "Desligada (modo local): os dados ficam só neste navegador."}</p>
      </div></header>
      {supabase && <>
        <p>{status.state === "initial-upload"
          ? "A nuvem ainda está vazia. Nada deste computador foi enviado até agora."
          : "Envie os dados deste computador quando a nuvem ainda não os tiver. Os dados daqui não são apagados nem alterados."}</p>
        {!prepared && <button type="button" className="secondary" onClick={prepare} disabled={busy}>{busy ? "Preparando…" : "Enviar os dados deste computador para a nuvem"}</button>}
        {prepared && summary && <div className="data-security-result" role="status">
          <strong>Resumo do envio</strong>
          <dl>
            <div><dt>Documentos</dt><dd>{summary.documentos}</dd></div>
            <div><dt>Registros de treino</dt><dd>{summary.historico}</dd></div>
            <div><dt>Imagens de conquistas especiais</dt><dd>{summary.imagens}</dd></div>
            <div><dt>Documentos já na nuvem</dt><dd>{prepared.alreadyInCloud.length}</dd></div>
          </dl>
          {prepared.alreadyInCloud.length > 0 && <p>Estes já existem na nuvem e não serão trocados, a não ser que você marque a opção abaixo: {prepared.alreadyInCloud.join(", ")}.</p>}
          {summary.avisos.length > 0 && <ul>{summary.avisos.map((text) => <li key={text}>{text}</li>)}</ul>}
          <p>Registros de treino que já estão na nuvem nunca são trocados por este envio.</p>
          <label className="checkbox-field"><input type="checkbox" checked={confirmed} disabled={busy} onChange={(event) => setConfirmed(event.target.checked)} />{CLOUD_UPLOAD_CONFIRMATION}</label>
          {prepared.alreadyInCloud.length > 0 && <label className="checkbox-field"><input type="checkbox" checked={overwrite} disabled={busy} onChange={(event) => setOverwrite(event.target.checked)} />Substituir na nuvem os documentos que já existem lá pela versão deste computador (a versão anterior fica guardada no histórico de versões da nuvem).</label>}
          <div className="backup-verification-actions">
            <button type="button" className="primary" onClick={send} disabled={busy || !confirmed}>{busy ? progress || "Enviando…" : "Confirmar envio"}</button>
            <button type="button" className="secondary" onClick={() => setPrepared(null)} disabled={busy}>Cancelar</button>
          </div>
        </div>}
        {outcome && (outcome.ok
          ? <div className="data-security-result" role="status"><strong>{outcome.message}</strong></div>
          : <p className="data-security-error" role="alert">{outcome.message}</p>)}
        <button type="button" className="secondary" onClick={signOut} disabled={busy}>{busy ? "Aguarde…" : "Sair da nuvem neste computador"}</button>
      </>}
    </section>
  );
}
