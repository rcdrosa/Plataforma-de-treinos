"use client";

import type { AppController } from "../../app/hooks/use-app-controller";

import { assetUrl } from "../../lib/asset-url";
// Barra superior: marca, navegação e ações da sessão.
export function AppTopBar({ ctx }: { ctx: AppController }) {
  const {
    administrativeAuthPhase,
    closeTrainerArea,
    closeWorkoutBuilder,
    exitSession,
    route,
    screen,
    trainerStandalone,
    workoutCreatorStandalone,
  } = ctx;
  return (
    <header className="topbar">
        <button className="brand" onClick={workoutCreatorStandalone ? closeWorkoutBuilder : exitSession} aria-label={workoutCreatorStandalone ? "Fechar criador de treino" : trainerStandalone ? "Fechar área do treinador" : "Voltar ao início"}>
          <img className="brand-logo" src={assetUrl("/terra-logo.png")} alt="TERRA" />
        </button>
        {workoutCreatorStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeWorkoutBuilder}>Fechar criador</button>
        ) : trainerStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeTrainerArea}>Fechar aba</button>
        ) : screen !== "select" && (!route.accessRole || administrativeAuthPhase === "authenticated") ? (
          <button className="admin-link" onClick={exitSession}>Encerrar sessão</button>
        ) : null}
      </header>
  );
}
