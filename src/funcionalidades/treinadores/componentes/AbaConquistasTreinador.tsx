"use client";

import { can } from "../../../app/controle-acesso.mjs";
import { BibliotecaConquistasAdministrador } from "../../gamificacao/componentes/BibliotecaConquistasAdministrador";
import { emitStoredState } from "../../../compartilhado/armazenamento/armazenamento";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Biblioteca de Conquistas do painel do Mestre.
export function AbaConquistasTreinador({ ctx }: { ctx: AppController }) {
  const {
    adminAba,
    administrativeAuthPhase,
    changeCatalogoConquistasAdministrador,
    currentRole,
    catalogoConquistasAdministrador,
    mountAdministrativePainel,
    perfisConquistaEspeciais,
  } = ctx;
  return (
    <BibliotecaConquistasAdministrador role={currentRole} catalogo={catalogoConquistasAdministrador} onChange={changeCatalogoConquistasAdministrador} especialAccess={{role:currentRole,hasManagementPermission:can(currentRole,"achievements:manage"),authenticated:administrativeAuthPhase==="authenticated",panelAuthorized:mountAdministrativePainel&&adminAba==="achievements"}} controlledPerfis={perfisConquistaEspeciais} onXpPerfisChanged={()=>emitStoredState("terra-alunos")} />
  );
}
