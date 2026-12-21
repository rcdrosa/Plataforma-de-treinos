"use client";

import { useState } from "react";
import { EquipeAvatarSelector } from "../../gamificacao/componentes/EquipeAvatarSelector";
import { AvatarBiblioteca } from "../../gamificacao/componentes/AvatarBiblioteca";
import { chooseAdministradorAvatar, treinadorAvatarPath } from "../../gamificacao/catalogo-avatares-equipe.mjs";
import { AVATAR_TEMPORADA } from "../../gamificacao/catalogo-avatares.mjs";
import { allowedAbaTreinador, can } from "../../../app/controle-acesso.mjs";
import { updateTreinadorAvatar } from "../perfis-treinador.mjs";
import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
import { AbaConquistasTreinador } from "./AbaConquistasTreinador";
import { AbaAcompanhamentoTreinador } from "./AbaAcompanhamentoTreinador";
import { AbaExerciciosTreinador } from "./AbaExerciciosTreinador";
import { AbaTreinosTreinador } from "./AbaTreinosTreinador";
import { AbaTreinadoresTreinador } from "./AbaTreinadoresTreinador";
import { AbaAlunosTreinador } from "./AbaAlunosTreinador";
import { TreinadorSecurityAba } from "./TreinadorSecurityAba";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Título e linha de apoio de cada aba (só texto; a aba em si não muda).
const ABA_HEAD: Record<string, [string, string]> = {
  tracking: ["Acompanhamento", "Como cada praticante está treinando."],
  workouts: ["Treinos", "Monte os treinos e prescreva a sequência de cada praticante."],
  exercises: ["Exercícios", "Biblioteca de exercícios usada nos treinos."],
  achievements: ["Conquistas", "Grupos de exercício, metas e reconhecimentos especiais."],
  avatars: ["Avatares", "Avatares da equipe e dos praticantes, por classe."],
  practitioners: ["Praticantes", "Perfis, PIN e acesso dos praticantes."],
  teachers: ["Treinadores", "Equipe e seus acessos."],
  security: ["Segurança dos dados", "Cópia de segurança e restauração dos dados deste computador."],
};

// Painel do treinador (Mestre/Conselheiro): menu lateral em três grupos (Dia a dia, Biblioteca, Gestão),
// o perfil do Mestre/Conselheiro no topo do menu (abre a escolha de avatar) e o conteúdo da aba.
export function PainelTreinador({ ctx }: { ctx: AppController }) {
  const {
    activeTreinadores,
    adminExercicios,
    adminAba,
    changeAbaTreinador,
    closeTreinadorArea,
    currentAdminAlunos,
    currentRole,
    catalogoConquistasAdministrador,
    masterProfile,
    openExercicioAdminAba,
    openTreinoAdminAba,
    route,
    routedAdministrativePerfil,
    setAdministradorVisual,
    setTreinadores,
    acompanhamentoDashboards,
    treinadorAuthorized,
    treinadorStandalone,
    bibliotecaTreinos,
  } = ctx;
  const [avatarOpen, setAvatarOpen] = useState(false);
  const me = currentRole === "guild-master"
    ? { name: masterProfile.name, role: "Mestre", avatar: masterProfile.avatarSrc }
    : routedAdministrativePerfil
      ? { name: routedAdministrativePerfil.name, role: "Treinador", avatar: treinadorAvatarPath(routedAdministrativePerfil.avatarSrc) }
      : null;
  const [title, support] = ABA_HEAD[adminAba] ?? ["Painel do treinador", ""];
  return (
    <div className={treinadorStandalone ? "trainer-page-shell gr-trainer-shell page-enter" : "modal-backdrop"} onClick={treinadorStandalone ? undefined : closeTreinadorArea}>
          <section className={`admin-modal role-${currentRole} gr-trainer ${treinadorStandalone ? "trainer-page" : ""}`} aria-label="Painel do treinador" onClick={e => e.stopPropagation()}>
            {!treinadorStandalone && <button className="modal-close" aria-label="Fechar" onClick={closeTreinadorArea}>×</button>}
            <aside className="gr-trainer-side">
              {me && <button type="button" className="gr-trainer-me" aria-expanded={avatarOpen} aria-controls="gr-trainer-avatar" onClick={() => setAvatarOpen(open => !open)} title="Trocar avatar">
                <span className="gr-medal gr-trainer-me-medal"><img src={assetUrl(me.avatar)} alt="" /></span>
                <span className="gr-trainer-me-id"><strong>{me.name}</strong><small>{me.role}</small></span>
              </button>}
              <nav className="admin-tabs gr-trainer-nav" aria-label="Abas administrativas">
              <p className="gr-trainer-group">Dia a dia</p>
              {allowedAbaTreinador(currentRole,"tracking") && <button aria-current={adminAba === "tracking" ? "page" : undefined} className={adminAba === "tracking" ? "active" : ""} onClick={() => changeAbaTreinador("tracking")}>Acompanhamento <b>{acompanhamentoDashboards.length}</b></button>}
              {allowedAbaTreinador(currentRole,"workouts") && <button aria-current={adminAba === "workouts" ? "page" : undefined} className={adminAba === "workouts" ? "active" : ""} onClick={openTreinoAdminAba}>Treinos <b>{bibliotecaTreinos.length}</b></button>}
              {["exercises","achievements","avatars"].some(aba => allowedAbaTreinador(currentRole,aba)) && <p className="gr-trainer-group">Biblioteca</p>}
              {allowedAbaTreinador(currentRole,"exercises") && <button aria-current={adminAba === "exercises" ? "page" : undefined} className={adminAba === "exercises" ? "active" : ""} onClick={openExercicioAdminAba}>Exercícios <b>{adminExercicios.length}</b></button>}
              {allowedAbaTreinador(currentRole,"achievements") && <button aria-current={adminAba === "achievements" ? "page" : undefined} className={adminAba === "achievements" ? "active" : ""} onClick={() => changeAbaTreinador("achievements")}>Conquistas <b>{catalogoConquistasAdministrador.definitions.length}</b></button>}
              {allowedAbaTreinador(currentRole,"avatars") && <button aria-current={adminAba === "avatars" ? "page" : undefined} className={adminAba === "avatars" ? "active" : ""} onClick={() => changeAbaTreinador("avatars")}>Avatares <b>{AVATAR_TEMPORADA.totalAvatars}</b></button>}
              {["practitioners","teachers","security"].some(aba => allowedAbaTreinador(currentRole,aba)) && <p className="gr-trainer-group">Gestão</p>}
              {allowedAbaTreinador(currentRole,"practitioners") && <button aria-current={adminAba === "practitioners" ? "page" : undefined} className={adminAba === "practitioners" ? "active" : ""} onClick={() => changeAbaTreinador("practitioners")}>Praticantes <b>{currentAdminAlunos.length}</b></button>}
              {allowedAbaTreinador(currentRole,"teachers") && <button aria-current={adminAba === "teachers" ? "page" : undefined} className={adminAba === "teachers" ? "active" : ""} onClick={() => changeAbaTreinador("teachers")}>Treinadores <b>{activeTreinadores.length}</b></button>}
              {allowedAbaTreinador(currentRole,"security") && <button aria-current={adminAba === "security" ? "page" : undefined} className={adminAba === "security" ? "active" : ""} onClick={() => changeAbaTreinador("security")}>Segurança dos dados</button>}
              </nav>
            </aside>

            <div className="gr-trainer-main">
            <header className="gr-trainer-head">
              <h1 className="gr-title">{title}</h1>
              {support && <p className="gr-mute">{support}</p>}
            </header>
            {avatarOpen && <div id="gr-trainer-avatar" className="gr-panel gr-trainer-avatar">
              {currentRole==="guild-master"&&<EquipeAvatarSelector role="guild-master" title="Avatar do Mestre" currentPath={masterProfile.avatarSrc} onConfirm={(_,id)=>{if(chooseAdministradorAvatar(id))setAdministradorVisual(atual=>chooseAdministradorAvatar(id,atual)??atual);}}/>}
              {currentRole==="counselor"&&routedAdministrativePerfil&&<EquipeAvatarSelector role="counselor" title="Meu avatar de Treinador" currentPath={treinadorAvatarPath(routedAdministrativePerfil.avatarSrc)} onConfirm={(path)=>setTreinadores(current=>updateTreinadorAvatar(current,routedAdministrativePerfil.id,path,"counselor",route.accessProfileId))}/>}
              <button type="button" className="secondary gr-btn-sm" onClick={() => setAvatarOpen(false)}>Fechar</button>
            </div>}

            {adminAba === "achievements" && currentRole === "guild-master" && treinadorAuthorized && can(currentRole,"achievements:manage") && <AbaConquistasTreinador ctx={ctx} />}
            {adminAba === "tracking" && <AbaAcompanhamentoTreinador ctx={ctx} />}

            {adminAba === "exercises" && <AbaExerciciosTreinador ctx={ctx} />}

            {adminAba === "workouts" && <AbaTreinosTreinador ctx={ctx} />}

            {adminAba === "teachers" && currentRole === "guild-master" && <AbaTreinadoresTreinador ctx={ctx} />}

            {adminAba === "practitioners" && <AbaAlunosTreinador ctx={ctx} />}

            {adminAba === "avatars" && currentRole === "guild-master" && treinadorAuthorized && can(currentRole,"avatars:view") && <AvatarBiblioteca />}
            {adminAba === "security" && <TreinadorSecurityAba ctx={ctx} />}
            </div>
          </section>
        </div>
  );
}
