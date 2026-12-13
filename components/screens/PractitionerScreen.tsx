"use client";
import { useState } from "react";
import { HistoricoTreinosAlunos } from "../practitioners/PractitionerWorkoutHistory";
import { GaleriaConquistasAlunos } from "../achievements/PractitionerAchievementGallery";
import type { AppController } from "../../app/hooks/use-app-controller";
import { PainelPersonagemAluno } from "./PractitionerCharacterPanel";
import { AbaPerfilAluno } from "./PractitionerProfileTab";
import { AbaTreinoAluno } from "./PractitionerTrainingTab";

const ABA_ORDER = ["profile", "training", "history", "achievements"] as const;

// Tela do Praticante: painel do personagem e abas Perfil, Treino de hoje, Registro de treinos e Galeria de conquistas.
// Decisão D-06: o aluno não exclui registro de treino. Só o Mestre, no modo assistido, mantém o "Excluir registro" de antes.
export function TelaAluno({ ctx }: { ctx: AppController }) {
  const {
    galeriaConquistasModel,
    galeriaConquistasVisible,
    assistidoAccessActive,
    currentNivelTreino,
    highlightedHistoricoId,
    historicoDeleteTriggerRef,
    historicoNotice,
    historicoStorage,
    abaPerfil,
    setHighlightedHistoricoId,
    setHistoricoDeleteConfirmation,
    setHistoricoDeleteStep,
    setHistoricoNotice,
    setPendingHistoricoDelete,
    setAbaPerfil,
    historicoTreinosAlunos,
  } = ctx;
  const [motion, setMotion] = useState<"gr-tab-enter" | "gr-tab-enter-back">("gr-tab-enter");
  const go = (aba: typeof ABA_ORDER[number]) => {
    setMotion(ABA_ORDER.indexOf(aba) >= ABA_ORDER.indexOf(abaPerfil as typeof ABA_ORDER[number]) ? "gr-tab-enter" : "gr-tab-enter-back");
    setAbaPerfil(aba);
  };
  const abaLabel = (long: string, short: string) => <><span className="gr-tab-long">{long}</span><span className="gr-tab-short" aria-hidden="true">{short}</span></>;
  return (
    <section className="workout-screen gr-shell page-enter">
          <PainelPersonagemAluno ctx={ctx} />

          <div className={`quest-panel ${abaPerfil === "training" ? `workout-tier-view ${currentNivelTreino}` : ""}`}>
            <nav className="profile-tabs gr-tabs" aria-label="Perfil do praticante">
              <button data-tab="profile" aria-current={abaPerfil === "profile" ? "page" : undefined} className={abaPerfil === "profile" ? "active" : ""} onClick={() => { go("profile"); setHighlightedHistoricoId(null); }}>{abaLabel("Perfil", "Perfil")}</button>
              <button data-tab="training" aria-current={abaPerfil === "training" ? "page" : undefined} className={abaPerfil === "training" ? "active" : ""} onClick={() => go("training")}>{abaLabel("Treino de hoje", "Hoje")}</button>
              <button data-tab="history" aria-current={abaPerfil === "history" ? "page" : undefined} className={abaPerfil === "history" ? "active" : ""} onClick={() => { go("history"); setHighlightedHistoricoId(null); setHistoricoNotice(""); }}>{abaLabel("Registro de treinos", "Registro")}</button>
              {galeriaConquistasVisible && <button data-tab="achievements" aria-current={abaPerfil === "achievements" ? "page" : undefined} className={abaPerfil === "achievements" ? "active" : ""} onClick={() => { go("achievements"); setHighlightedHistoricoId(null); }}>{abaLabel("Galeria de conquistas", "Conquistas")}</button>}
            </nav>
            <div className={`gr-tab-body ${motion}`} key={abaPerfil}>
            {abaPerfil === "profile" ? <AbaPerfilAluno ctx={ctx} /> : abaPerfil === "achievements" ? (
              <GaleriaConquistasAlunos model={galeriaConquistasModel} />
            ) : abaPerfil === "history" ? (
              <HistoricoTreinosAlunos
                entries={historicoTreinosAlunos}
                storage={historicoStorage}
                notice={historicoNotice}
                highlightedId={highlightedHistoricoId}
                onDelete={assistidoAccessActive ? (entry,button)=>{historicoDeleteTriggerRef.current=button;setPendingHistoricoDelete(entry.id);setHistoricoDeleteStep("initial");setHistoricoDeleteConfirmation("");setHistoricoNotice("")} : undefined}
              />
            ) : <AbaTreinoAluno ctx={ctx} />}
            </div>
          </div>
        </section>
  );
}
