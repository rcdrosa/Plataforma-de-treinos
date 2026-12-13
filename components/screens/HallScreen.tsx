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
    cyclePlans,
    hallSearch,
    profileCompletedCyclePlans,
    ranking,
    setHallSearch,
    sortedActiveStudents,
  } = ctx;
  return (
    <section className="select-screen page-enter">
          <div className="eyebrow">RPG TERRA · ESTAÇÃO DE TREINO</div>
          <h1>Quem está cruzando os Portões da Força?</h1>
          <p className="lead">Escolha um perfil para entrar no RPG TERRA.</p>
          <label className="hall-search"><span>LOCALIZAR PERFIL</span><input type="search" value={hallSearch} onChange={event => setHallSearch(event.target.value)} placeholder="Digite um nome" /></label>
          <div className="student-grid">
            {sortedActiveStudents.map((item, index) => { const plan=normalizeCyclePlan(cyclePlans[item.name]); const sequence=sequenceLabel(plan.workoutIds.length); return (
              <button className={`student-card ${profileRole(item) !== "practitioner" ? "administrative-profile" : ""} ${"isTestData" in item && item.isTestData ? "test-profile" : ""}`} key={`${item.name}-${index}`} onClick={() => chooseStudent(item)}>
                {"isTestData" in item && item.isTestData && <span className="test-profile-badge">PERFIL DE TESTE</span>}
                {"avatarSrc" in item ? <span className="game-avatar card role-avatar"><img src={assetUrl(profileRole(item)==="counselor"?counselorAvatarPath(item.avatarSrc):item.avatarSrc)} alt={`Avatar de ${item.roleLabel}`} onError={event=>{const fallback=profileRole(item)==="counselor"?DEFAULT_COUNSELOR_AVATAR:DEFAULT_MASTER_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar classId={item.classId} className={item.className} gender={item.avatarGender} level={item.level} context="hall" />}
                <span className={`student-footer ${profileRole(item) !== "practitioner" ? "administrative-footer" : ""}`}><span className="student-copy"><strong>{profileRole(item) === "guild-master" ? "RR" : profileRole(item) === "practitioner" ? practitionerFirstName(item.name) : item.name}</strong><small>{"roleLabel" in item ? item.roleLabel : item.className}</small></span>{profileRole(item) === "practitioner" && <span className="student-stats"><span className="card-sequence">TREINO {sequence}</span><span className="level">NÍVEL <b>{item.level}</b></span></span>}</span>
              </button>
            )})}
            {!sortedActiveStudents.length && <p className="hall-empty">Nenhum perfil encontrado.</p>}
          </div>
          <div className="station-note"><span>●</span> Estação disponível</div>
          {profileCompletedCyclePlans.length > 0 && <section className="completion-notices" aria-label="Notificações de tarefas concluídas"><div className="completion-heading"><p className="eyebrow">FEITOS RECENTES</p><h2>Tarefas concluídas</h2></div><div className="completion-balloon-list">{profileCompletedCyclePlans.map(([name,rawPlan]) => { const practitioner=adminStudents.find(item=>item.name===name); const plan=normalizeCyclePlan(rawPlan); return <article className="completion-balloon" key={name}>{practitioner && <GameAvatar className={practitioner.className} gender={practitioner.avatarGender} level={practitioner.level} size="tiny" />}<span className="completion-mark">✓</span><div><small>TAREFA CONCLUÍDA</small><strong>{name}</strong><p>{plan.totalCycles} ciclos {sequenceLabel(plan.workoutIds.length)} finalizados</p></div></article> })}</div></section>}
          <div className="home-summaries">
            <section className="loot-ranking"><div className="ranking-title"><div><p className="eyebrow">FREQUÊNCIA DO MÊS</p><h2>Dias treinados</h2></div><p>Zera no primeiro dia de cada mês.</p></div><div className="ranking-list">{ranking.map((item,index) => <div className={`ranking-row place-${index+1}`} key={item.name}><span className="rank-position">{index+1}</span><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="rank-name"><strong>{item.name}</strong><small>{item.className}</small></div><div className="loot-gems"><span>{Array.from({length:Math.min(item.points,8)}).map((_,pointIndex) => <i key={pointIndex}>◆</i>)}</span><b>{item.points}</b><small>dias</small></div></div>)}</div></section>
          </div>
        </section>
  );
}
