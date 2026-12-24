"use client";

import { GameAvatar } from "../../funcionalidades/gamificacao/componentes/GameAvatar";
import { DEFAULT_TREINADOR_AVATAR, DEFAULT_ADMINISTRADOR_AVATAR, treinadorAvatarPath } from "../../funcionalidades/gamificacao/catalogo-avatares-equipe.mjs";
import { perfilRole } from "../../funcionalidades/alunos/perfis-selecao.mjs";
import { nomeCartaoAluno, nomeExibicaoAluno } from "../../funcionalidades/alunos/cadastro-aluno.mjs";
import { normalizePlanoCiclo } from "../../compartilhado/utilitarios/normalizadores";
import { sequenciaLabel } from "../../compartilhado/utilitarios/utilitarios";
import type { AppController } from "../hooks/use-app-controller";

import { assetUrl } from "../../compartilhado/utilitarios/asset-url";
import { rotuloCargoExibicao } from "../../compartilhado/utilitarios/rotulos-exibicao.mjs";
import { ABA_NOVA } from "../navegacao-perfis.mjs";
import { AVISO_SESSAO_ENCERRADA_TEXTO } from "../../funcionalidades/alunos/fim-sessao.mjs";
// Escolha de perfil: praticantes, Mestre e treinadores (o ranking do mês deixou de ser exibido aqui).
// E1: cada cartão é um link que abre o perfil numa aba nova; esta aba (o portal) fica como está.
// Relato de 22/12/2026 02:19: o cartão do administrador (RR) tem a estrutura do cartão do aluno (avatar inteiro, sem
// recorte em círculo, mesma proporção e rodapé); só o do treinador continua como linha larga com o avatar em círculo.
export function TelaSelecaoPerfil({ ctx }: { ctx: AppController }) {
  const {
    adminAlunos,
    avisoSessaoEncerrada,
    perfilHref,
    buscaPerfis,
    perfilCompletedPlanosCiclo,
    setBuscaPerfis,
    sortedActiveAlunos,
  } = ctx;
  return (
    <section className="select-screen gr-hall page-enter">
          <header className="gr-hall-head">
            <div>
              {avisoSessaoEncerrada && <p className="aviso-sessao-encerrada" role="status">{AVISO_SESSAO_ENCERRADA_TEXTO}</p>}
              <h1>Quem vai treinar hoje?</h1>
              <p className="lead">Escolha seu perfil para entrar.</p>
            </div>
            <label className="hall-search"><span className="gr-sr-only">Buscar perfil por nome</span><input type="search" value={buscaPerfis} onChange={event => setBuscaPerfis(event.target.value)} placeholder="Buscar por nome" /></label>
          </header>
          <div className="student-grid">
            {sortedActiveAlunos.map((item, index) => (
              <a className={`student-card ${perfilRole(item) === "counselor" ? "administrative-profile" : ""} ${"isTestData" in item && item.isTestData ? "test-profile" : ""}`} key={`${item.id || item.name}-${index}`} href={perfilHref(item) ?? undefined} target={ABA_NOVA.target} rel={ABA_NOVA.rel}>
                {"isTestData" in item && item.isTestData && <span className="test-profile-badge">Perfil de teste</span>}
                {"avatarSrc" in item ? <span className="game-avatar card role-avatar"><img src={assetUrl(perfilRole(item)==="counselor"?treinadorAvatarPath(item.avatarSrc):item.avatarSrc)} alt={`Avatar de ${rotuloCargoExibicao(item.roleLabel)}`} onError={event=>{const fallback=perfilRole(item)==="counselor"?DEFAULT_TREINADOR_AVATAR:DEFAULT_ADMINISTRADOR_AVATAR;if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}} /></span> : <GameAvatar classId={item.classId} className={item.className} variante={item.avatarVariant} level={item.level} context="hall" />}
                <span className={`student-footer ${perfilRole(item) === "counselor" ? "administrative-footer" : ""}`}><span className="student-copy"><strong>{perfilRole(item) === "guild-master" ? "RR" : perfilRole(item) === "practitioner" ? nomeCartaoAluno(item) : item.name}</strong><small>{"roleLabel" in item ? rotuloCargoExibicao(item.roleLabel) : item.className}</small></span>{perfilRole(item) === "practitioner" && <span className="student-stats"><span className="level" aria-label={`Nível ${item.level}`}><b>{item.level}</b></span></span>}{perfilRole(item) !== "practitioner" && <span className="gr-hall-chev" aria-hidden="true">›</span>}</span>
              </a>
            ))}
            {!sortedActiveAlunos.length && <p className="hall-empty">Nenhum perfil encontrado.</p>}
            {!buscaPerfis && !sortedActiveAlunos.some(item => perfilRole(item) === "practitioner") && <p className="hall-empty" role="status">Nenhum aluno cadastrado. O administrador cadastra os alunos na aba Alunos, em Novo aluno.</p>}
          </div>
          {perfilCompletedPlanosCiclo.length > 0 && <section className="completion-notices gr-panel" aria-label="Notificações de tarefas concluídas"><h2 className="gr-pt">Tarefas concluídas</h2><div className="completion-balloon-list">{perfilCompletedPlanosCiclo.map(([id,rawPlan]) => { const practitioner=adminAlunos.find(item=>item.id===id); const plan=normalizePlanoCiclo(rawPlan); return <article className="completion-balloon" key={id}>{practitioner && <GameAvatar className={practitioner.className} variante={practitioner.avatarVariant} level={practitioner.level} size="tiny" />}<span className="completion-mark" aria-hidden="true">✓</span><div><small>Tarefa concluída</small><strong>{practitioner ? nomeExibicaoAluno(practitioner) : ""}</strong><p>{plan.totalCycles} {plan.totalCycles === 1 ? "ciclo" : "ciclos"} {sequenciaLabel(plan.workoutIds.length)} {plan.totalCycles === 1 ? "finalizado" : "finalizados"}</p></div></article> })}</div></section>}
        </section>
  );
}
