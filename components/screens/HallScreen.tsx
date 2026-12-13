"use client";

import { GameAvatar } from "../shared/GameAvatar";
import { DEFAULT_COUNSELOR_AVATAR, DEFAULT_MASTER_AVATAR, counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { profileRole } from "../../app/hall-profiles.mjs";
import { practitionerFirstName } from "../../app/practitioner-registration.mjs";
import { normalizeCyclePlan } from "../../lib/normalizers";
import { sequenceLabel } from "../../lib/utils";
import type { AppController } from "../../app/hooks/use-app-controller";

import { assetUrl } from "../../lib/asset-url";
// Hall da guilda: seleção de praticante, ranking do mês e acesso administrativo.
export function HallScreen({ ctx }: { ctx: AppController }) {
  const {
    adminStudents,
    chooseStudent,
    hallSearch,
    profileCompletedCyclePlans,
    ranking,
    setHallSearch,
    sortedActiveStudents,
  } = ctx;
  const monthName = new Date().toLocaleDateString("pt-BR", { month: "long" });
  const maxPoints = Math.max(1, ...ranking.map(item => item.points));
  return (
    <section className="select-screen gr-hall page-enter">
          <header className="gr-hall-head">
            <div>
              <h1>Quem está cruzando os Portões da Força?</h1>
              <p className="lead">Escolha seu perfil para entrar.</p>
            </div>
            <label className="hall-search"><span className="gr-sr-only">Buscar perfil por nome</span><input type="search" value={hallSearch} onChange={event => setHallSearch(event.target.value)} placeholder="Buscar por nome" /></label>
          </header>
          <div className="student-grid">
            {sortedActiveStudents.map((item, index) => (
              <button className={`student-card ${profileRole(item) !== "practitioner" ? "administrative-profile" : ""} ${"isTestData" in item && item.isTestData ? "test-profile" : ""}`} key={`${item.name}-${index}`} onClick={() => chooseStudent(item)}>
                {"isTestData" in item && item.isTestData && <span className="test-profile-badge">Perfil de teste</span>}
                {"avatarSrc" in item ? <span className="game-avatar card role-avatar"><img src={assetUrl(profileRole(item)==="counselor"?counselorAvatarPath(item.avatarSrc):item.avatarSrc)} alt={`Avatar de ${item.roleLabel}`} onError={event=>{const fallback=profileRole(item)==="counselor"?DEFAULT_COUNSELOR_AVATAR:DEFAULT_MASTER_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar classId={item.classId} className={item.className} gender={item.avatarGender} level={item.level} context="hall" />}
                <span className={`student-footer ${profileRole(item) !== "practitioner" ? "administrative-footer" : ""}`}><span className="student-copy"><strong>{profileRole(item) === "guild-master" ? "RR" : profileRole(item) === "practitioner" ? practitionerFirstName(item.name) : item.name}</strong><small>{"roleLabel" in item ? item.roleLabel : item.className}</small></span>{profileRole(item) === "practitioner" && <span className="student-stats"><span className="level" aria-label={`Nível ${item.level}`}><b>{item.level}</b></span></span>}{profileRole(item) !== "practitioner" && <span className="gr-hall-chev" aria-hidden="true">›</span>}</span>
              </button>
            ))}
            {!sortedActiveStudents.length && <p className="hall-empty">Nenhum perfil encontrado.</p>}
          </div>
          <div className="station-note"><span aria-hidden="true">●</span> Estação disponível</div>
          {profileCompletedCyclePlans.length > 0 && <section className="completion-notices gr-panel" aria-label="Notificações de tarefas concluídas"><h2 className="gr-pt">Tarefas concluídas</h2><div className="completion-balloon-list">{profileCompletedCyclePlans.map(([name,rawPlan]) => { const practitioner=adminStudents.find(item=>item.name===name); const plan=normalizeCyclePlan(rawPlan); return <article className="completion-balloon" key={name}>{practitioner && <GameAvatar className={practitioner.className} gender={practitioner.avatarGender} level={practitioner.level} size="tiny" />}<span className="completion-mark" aria-hidden="true">✓</span><div><small>TAREFA CONCLUÍDA</small><strong>{name}</strong><p>{plan.totalCycles} {plan.totalCycles === 1 ? "ciclo" : "ciclos"} {sequenceLabel(plan.workoutIds.length)} {plan.totalCycles === 1 ? "finalizado" : "finalizados"}</p></div></article> })}</div></section>}
          <div className="home-summaries">
            <section className="loot-ranking gr-panel"><h2 className="gr-pt">Dias treinados em {monthName} <small>zera todo dia 1</small></h2>{ranking.length ? <div className="ranking-list" style={{"--rank-rows":Math.ceil(ranking.length/2)} as React.CSSProperties}>{ranking.map((item,index) => <div className={`ranking-row place-${index+1}`} key={item.name}><span className="rank-position">{index+1}</span><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><strong className="rank-name">{item.name}</strong><span className="gr-bar" aria-hidden="true"><i style={{width:`${Math.round(item.points/maxPoints*100)}%`}} /></span><b className="rank-days">{item.points} {item.points === 1 ? "dia" : "dias"}</b></div>)}</div> : <p className="gr-empty">Nenhum treino concluído neste mês.</p>}</section>
          </div>
        </section>
  );
}
