"use client";

import { DataSecurityBackup } from "../security/DataSecurityBackup";
import { DemoAlunoControl } from "../security/DemoPractitionerControl";
import { CloudPainel } from "../cloud/CloudPanel";
import { can } from "../../app/access-control.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Segurança dos Dados: backup e restauração.
export function TreinadorSecurityAba({ ctx }: { ctx: AppController }) {
  const {
    adminExercicios,
    currentRole,
    catalogoConquistasAdministrador,
    treinadorAuthorized,
    bibliotecaTreinos,
  } = ctx;
  return (
    <><DataSecurityBackup authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")}/><CloudPainel authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")}/>{process.env.NODE_ENV==="development"&&<DemoAlunoControl authorized={currentRole==="guild-master"&&treinadorAuthorized&&can(currentRole,"data-security:export")} treinos={bibliotecaTreinos} catalogoExercicios={adminExercicios} catalogo={catalogoConquistasAdministrador}/>}</>
  );
}
