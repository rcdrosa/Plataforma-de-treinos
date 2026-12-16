"use client";

import { GameAvatar } from "../../gamificacao/componentes/GameAvatar";
import { CURRENT_TEMPORADA } from "../../gamificacao/configuracao-temporada.mjs";
import { AlunoEarnedEmblemas } from "../../gamificacao/componentes/AlunoEarnedEmblemas";
import type { AppController } from "../../../app/hooks/use-app-controller";
import { nomeExibicaoAluno } from "../cadastro-aluno.mjs";

// Painel lateral do personagem: avatar em medalhão, nível, experiência, evolução do avatar, emblemas e "Quase lá".
// No celular vira um cabeçalho de até 72 px (medalhão, nome, classe e nível, barra de XP e sair).
export function PainelPersonagemAluno({ ctx }: { ctx: AppController }) {
  const {
    galeriaConquistasModel,
    galeriaConquistasVisible,
    conquistaShowcaseModel,
    sairParaMenu,
    nivelXpTarget,
    setAbaPerfil,
    student,
    alunoAvatarStage,
    totalXp,
    xpProgress,
    xpView,
  } = ctx;
  // "Quase lá": as 3 famílias da Galeria mais perto do próximo marco (dado já calculado pela Galeria).
  const almost = galeriaConquistasModel.visible && galeriaConquistasModel.state === "active"
    ? galeriaConquistasModel.sections.flatMap(section => section.cards)
      .filter(card => card.started && card.hasNext && card.status !== "waiting" && card.progressPercent < 100)
      .sort((a, b) => b.progressPercent - a.progressPercent)
      .slice(0, 3)
    : [];
  const evolution = alunoAvatarStage < CURRENT_TEMPORADA.avatarStageCount
    ? `Seu avatar muda no nível ${alunoAvatarStage * CURRENT_TEMPORADA.levelsPerAvatarStage + 1}`
    : "Avatar no estágio final";
  return (
    <aside className="character-panel gr-ficha" aria-label={`Perfil de ${nomeExibicaoAluno(student)}`}>
            <div className="gr-ficha-medal"><GameAvatar classId={"classId" in student ? student.classId : undefined} className={student.className} variante={"avatarVariant" in student ? student.avatarVariant : "a"} level={student.level} size="hero" context="profile" /></div>
            <div className="gr-ficha-id">
              <h2>{nomeExibicaoAluno(student)}</h2>
              <p className="class-name">{student.className} · Nível {student.level}</p>
            </div>
            <div className="gr-ficha-xp">
              <div className="xp-label"><span>Experiência</span><b>{xpView.isMaxLevel?`${totalXp.toLocaleString("pt-BR")} pontos · ${xpView.maxLevelLabel}`:<><strong>{xpView.xp.toLocaleString("pt-BR")}</strong> / {nivelXpTarget?.toLocaleString("pt-BR")} pontos</>}</b></div>
              {!xpView.isMaxLevel&&<div className="gr-bar xp-bar" role="progressbar" aria-label="Experiência no nível atual" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpProgress)}><i style={{width:`${xpProgress}%`}} /></div>}
              <p className="avatar-evolution">{evolution} · avatar {alunoAvatarStage} de {CURRENT_TEMPORADA.avatarStageCount}</p>
            </div>
            <button type="button" className="gr-ficha-exit" aria-label="Encerrar sessão" onClick={sairParaMenu}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H9M15 8l4 4-4 4M19 12H9.5"/></svg></button>
            {almost.length > 0 && <section className="gr-almost" aria-labelledby="gr-almost-title">
              <div className="gr-almost-head"><h3 id="gr-almost-title">Quase lá</h3>{galeriaConquistasVisible&&<button type="button" className="gr-link" onClick={()=>setAbaPerfil("achievements")}>Ver galeria</button>}</div>
              {almost.map(card => <div className="gr-almost-row" key={card.id}><div className="gr-almost-line"><span>{card.name}{card.nextLabel ? ` · ${card.nextLabel}` : ""}</span><span className="gr-mute">{card.currentLabel}</span></div><div className="gr-bar" aria-hidden="true"><i style={{width:`${card.progressPercent}%`}} /></div></div>)}
            </section>}
            <AlunoEarnedEmblemas model={conquistaShowcaseModel} onOpenGaleria={galeriaConquistasVisible?()=>setAbaPerfil("achievements"):undefined} />
          </aside>
  );
}
