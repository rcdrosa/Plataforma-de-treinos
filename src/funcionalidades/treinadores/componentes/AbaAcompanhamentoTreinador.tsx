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
    escopoDoAcompanhamento,
    treinadorAuthorized,
    avisoConsultaBloqueada,
    setAvisoConsultaBloqueada,
  } = ctx;
  // C4: o professor também abre o Acompanhamento, só com os alunos dele. A consulta somente leitura de registro
  // (aba nova) continua só do professor administrador: para o professor os botões de consulta não aparecem.
  const administrador = currentRole === "guild-master";
  return (
    <>
    {/* D4: o navegador bloqueou a aba da consulta */}
    {avisoConsultaBloqueada && <p className="history-notice aviso-consulta-bloqueada" role="alert">{avisoConsultaBloqueada} <button type="button" className="secondary gr-btn-sm" onClick={() => setAvisoConsultaBloqueada("")}>Fechar</button></p>}
    <AcompanhamentoAluno
              authorized={(administrador || currentRole === "counselor") && treinadorAuthorized && can(currentRole,"tracking:view")}
              items={acompanhamentoDashboards}
              evaluationDate={localIsoDate()}
              onOpenPerfil={administrador ? chooseAluno : undefined}
              hrefPerfil={perfilHref}
              onOpenRegistro={administrador ? openRegistroTreinoAcompanhado : undefined}
              registros={administrador ? allHistoricoTreinos : escopoDoAcompanhamento.registros}
              perfis={administrador ? adminAlunos : escopoDoAcompanhamento.alunos}
              treinadores={treinadores}
              catalogoExercicios={adminExercicios}
            />
    </>
  );
}
