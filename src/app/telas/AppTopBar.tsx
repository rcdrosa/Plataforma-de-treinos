"use client";

import type { AppController } from "../hooks/use-app-controller";

import { assetUrl } from "../../compartilhado/utilitarios/asset-url";
// Barra superior: marca, navegação e ações da sessão.
export function AppTopBar({ ctx }: { ctx: AppController }) {
  const {
    administrativeAuthPhase,
    closeTreinadorArea,
    closeCriadorTreino,
    exitSession,
    assistidoAccessActive,
    voltarAoAcompanhamento,
    route,
    tela,
    treinadorStandalone,
    criadorTreinoStandalone,
  } = ctx;
  return (
    <header className="topbar">
        <button className="brand" onClick={criadorTreinoStandalone ? closeCriadorTreino : exitSession} aria-label={criadorTreinoStandalone ? "Fechar criador de treino" : treinadorStandalone ? "Fechar área do treinador" : "Voltar ao início"}>
          <img className="brand-logo" src={assetUrl("/terra-logo.png")} alt="TERRA" />
        </button>
        {criadorTreinoStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeCriadorTreino}>Fechar criador</button>
        ) : treinadorStandalone ? (
          <button className="admin-link trainer-close-tab" onClick={closeTreinadorArea}>Fechar aba</button>
        ) : tela !== "select" && (!route.accessRole || administrativeAuthPhase === "authenticated") ? (
          <span className="topbar-acoes">
            {voltarAoAcompanhamento && !assistidoAccessActive && <a className="admin-link" href={voltarAoAcompanhamento}>Voltar ao Acompanhamento</a>}
            <button className="admin-link" onClick={exitSession}>Encerrar sessão</button>
          </span>
        ) : null}
      </header>
  );
}
