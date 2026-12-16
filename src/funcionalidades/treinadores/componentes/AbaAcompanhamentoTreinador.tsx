"use client";

import { AcompanhamentoAluno } from "../../acompanhamento/componentes/AcompanhamentoAluno";
import { can } from "../../../app/controle-acesso.mjs";
import { localIsoDate } from "../../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Acompanhamento: alertas e evolução dos praticantes.
export function AbaAcompanhamentoTreinador({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    adminAlunos,
    allHistoricoTreinos,
    chooseAluno,
    perfilHref,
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
              hrefPerfil={perfilHref}
              onOpenRegistro={openRegistroTreinoAcompanhado}
              registros={allHistoricoTreinos}
              perfis={adminAlunos}
              treinadores={treinadores}
              catalogoExercicios={adminExercicios}
            />
  );
}
