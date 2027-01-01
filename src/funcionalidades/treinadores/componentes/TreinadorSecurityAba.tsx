"use client";

import { DataSecurityBackup } from "../../backup/componentes/DataSecurityBackup";
import { DemoAlunoControl } from "../../alunos/componentes/DemoAlunoControl";
import { CloudPainel } from "../../nuvem/componentes/CloudPainel";
import { PendentesPorNomePainel } from "../../alunos/componentes/PendentesPorNomePainel";
import { AvisoAlteracoesGuardadas } from "../../nuvem/componentes/AvisoAlteracoesGuardadas";
import { AlteracoesGuardadasPainel } from "../../nuvem/componentes/AlteracoesGuardadasPainel";
import { can } from "../../../app/controle-acesso.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Segurança dos Dados: backup e restauração.
export function TreinadorSecurityAba({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    currentRole,
    catalogoConquistasAdministrador,
    treinadorAuthorized,
    bibliotecaTreinos,
    adminAlunos,
  } = ctx;
  // F1: dados guardados pelo nome (pendentesPorNome), só para o professor administrador; sem pendentes, não aparece
  // Item 1.3: alterações guardadas neste computador (conflitos da nuvem), também só para o administrador; sem itens, não aparece
  return (
    <><AvisoAlteracoesGuardadas/><DataSecurityBackup authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")}/><PendentesPorNomePainel authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")} alunos={adminAlunos}/><AlteracoesGuardadasPainel authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")}/><CloudPainel authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")}/>{process.env.NODE_ENV==="development"&&<DemoAlunoControl authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")} treinos={bibliotecaTreinos} catalogoExercicios={adminExercicios} catalogo={catalogoConquistasAdministrador}/>}</>
  );
}
