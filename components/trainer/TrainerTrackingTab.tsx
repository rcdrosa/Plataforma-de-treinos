"use client";

import { AcompanhamentoAluno } from "../practitioners/PractitionerTracking";
import { can } from "../../app/access-control.mjs";
import { localIsoDate } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Acompanhamento: alertas e evolução dos praticantes.
export function AbaAcompanhamentoTreinador({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    adminAlunos,
    allHistoricoTreinos,
    chooseAluno,
    currentRole,
    openRegistroTreinoAcompanhado,
    treinadores,
    acompanhamentoDashboards,
    treinadorAuthorized,
  } = ctx;
  return (
    <AcompanhamentoAluno
              authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"tracking:view")}
              items={acompanhamentoDashboards}
              evaluationDate={localIsoDate()}
              onOpenPerfil={chooseAluno}
              onOpenRegistro={openRegistroTreinoAcompanhado}
              registros={allHistoricoTreinos}
              perfis={adminAlunos}
              treinadores={treinadores}
              catalogoExercicios={adminExercicios}
            />
  );
}
