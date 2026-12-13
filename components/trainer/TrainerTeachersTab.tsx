"use client";

import { GameAvatar } from "../shared/GameAvatar";
import { TeamAvatarSelector } from "../avatars/TeamAvatarSelector";
import { counselorAvatarPath } from "../../app/team-avatar-catalog.mjs";
import { activeCounselorsForPractitioner, practitionerLinkLabel } from "../../app/teacher-profiles.mjs";
import type { TeacherProfile } from "../../lib/types";
import type { AppController } from "../../app/hooks/use-app-controller";

import { assetUrl } from "../../lib/asset-url";
import { MoreMenu } from "../shared/MoreMenu";
// Aba Professores (somente Mestre).
export function TrainerTeachersTab({ ctx }: { ctx: AppController }) {
  const {
    activeTeachers,
    adminStudents,
    duplicateTeacherLinks,
    editTeacher,
    quarantinedTeachers,
    requestTeacherAction,
    resetTeacherDraft,
    saveTeacher,
    setTeacherDraft,
    setTeacherView,
    teacherDraft,
    teacherNameRef,
    teacherView,
    teachers,
    toggleTeacherPractitioner,
  } = ctx;
  return (
    <div className="teacher-section gr-teachers">
                <header className="teacher-management-header"><div><h3 className="gr-pt">{teacherView === "active" ? "Professores ativos" : "Quarentena de professores"}</h3><small>{teacherView === "active" ? "Cadastre professores e administre seus vínculos." : "Perfis sem acesso, com histórico preservado e vínculos encerrados."}</small></div><div className="teacher-header-actions"><button type="button" className="secondary" onClick={() => { setTeacherView("active"); resetTeacherDraft(); }}>+ Novo professor</button><button type="button" className={`quarantine-view-button ${teacherView === "quarantine" ? "active" : ""}`} onClick={() => setTeacherView(teacherView === "active" ? "quarantine" : "active")}>{teacherView === "active" ? <>▣ Quarentena <b>{quarantinedTeachers.length}</b></> : <>← Voltar aos professores</>}</button></div></header>
                {duplicateTeacherLinks.length > 0 && <p role="alert" className="teacher-link-warning">Vínculos duplicados legados: {duplicateTeacherLinks.map(item=>item.name).join(", ")}. Resolva editando um dos Conselheiros. A prescrição desses praticantes está suspensa até a correção.</p>}
                {teacherView === "active" ? <div className="teacher-management"><form className="admin-form teacher-form" onSubmit={saveTeacher}>
                  <div><h3 className="gr-pt">{teacherDraft.id ? "Editar professor" : "Cadastrar professor"}</h3><small>Todo perfil é criado com PIN inicial 0000.</small></div>
                  <label>Nome<input ref={teacherNameRef} value={teacherDraft.name} onChange={event => setTeacherDraft({...teacherDraft,name:event.target.value})} placeholder="Nome do professor" required /></label>
                  <label>Forma de apresentação<select value={teacherDraft.presentation} onChange={event => setTeacherDraft({...teacherDraft,presentation:event.target.value})}><option>Conselheiro</option><option>Conselheira</option></select></label>
                  <TeamAvatarSelector role="counselor" title="Avatar do Conselheiro" currentPath={counselorAvatarPath(teacherDraft.avatarSrc)} onConfirm={(path)=>setTeacherDraft({...teacherDraft,avatarSrc:path})}/>

                  <div className="form-actions">{teacherDraft.id && <button type="button" className="secondary" onClick={resetTeacherDraft}>Cancelar</button>}<button className="primary" type="submit">{teacherDraft.id ? "Salvar professor" : "Cadastrar professor"}</button></div>
                </form>
                <fieldset className="teacher-links"><legend>Praticantes vinculados <span>{teacherDraft.practitionerIds.length ? teacherDraft.practitionerIds.length + (teacherDraft.practitionerIds.length === 1 ? " selecionado" : " selecionados") : "Nenhum selecionado"}</span></legend><div className="teacher-card-grid">{adminStudents.filter(item => item.active && !item.quarantined).map(item => { const selected=teacherDraft.practitionerIds.includes(item.id); const other=activeCounselorsForPractitioner(teachers,item.id).filter((owner: TeacherProfile)=>owner.id!==teacherDraft.id); return <button type="button" key={item.id} className={"teacher-mini-card " + (selected ? "selected " : "") + (other.length ? "assigned" : "")} aria-pressed={selected} onClick={() => toggleTeacherPractitioner(item.id)}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><span><strong>{item.name}</strong><small>{item.className} · nível {item.level}</small>{other.length > 0 && <em>Com {other.map((owner: TeacherProfile)=>owner.name).join(" e ")}</em>}</span><b>{selected ? "✓" : "+"}</b></button> })}</div></fieldset>
                <div className="admin-list teacher-list"><div className="list-heading"><strong>Professores cadastrados</strong><small>Quarentena encerra vínculos sem apagar registros</small></div>{activeTeachers.length ? activeTeachers.map(teacher => <article className="teacher-row" key={teacher.id}><img src={assetUrl(counselorAvatarPath(teacher.avatarSrc))} alt="" /><div><strong>{teacher.name}</strong><small>{teacher.presentation}</small><span>{practitionerLinkLabel(teacher.practitionerIds.length)}</span></div><div><button type="button" className="secondary" onClick={() => editTeacher(teacher)}>Editar</button> <MoreMenu label={"Mais ações para "+teacher.name}><button type="button" className="remove-button gr-danger" onClick={() => requestTeacherAction(teacher.id,"quarantine")}>Mover para a quarentena</button></MoreMenu></div></article>) : <div className="quarantine-empty"><strong>Nenhum professor ativo</strong><small>Cadastre um novo professor ou restaure um perfil da quarentena.</small></div>}</div></div> : <div className="teacher-quarantine-list">{quarantinedTeachers.length ? quarantinedTeachers.map(teacher => <article className="teacher-quarantine-card" key={teacher.id}><img src={assetUrl(counselorAvatarPath(teacher.avatarSrc))} alt="" /><div><small className="gr-chip state">Em quarentena{teacher.quarantinedAt ? ` desde ${new Date(teacher.quarantinedAt).toLocaleDateString("pt-BR")}` : ""}</small><strong>{teacher.name}</strong><span>{teacher.presentation} · {practitionerLinkLabel(teacher.practitionerIds.length,true)}</span></div><footer><button type="button" className="restore-practitioner-button" onClick={() => requestTeacherAction(teacher.id,"restore")}>Restaurar</button><button type="button" className="remove-button" onClick={() => requestTeacherAction(teacher.id,"permanent")}>Excluir definitivamente</button></footer></article>) : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum professor está aguardando decisão.</small></div>}</div>}
              </div>
  );
}
