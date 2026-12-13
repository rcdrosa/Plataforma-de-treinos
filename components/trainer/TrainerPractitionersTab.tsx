"use client";

import { useState } from "react";
import { GameAvatar } from "../shared/GameAvatar";
import { MoreMenu } from "../shared/MoreMenu";
import { canManagePractitionerRegistration, formatCivilBirthDate, practitionerAge } from "../../app/practitioner-registration.mjs";
import type { AppController } from "../../app/hooks/use-app-controller";

// Aba Praticantes: lista densa (PIN mascarado com "mostrar"), Editar visível e as demais ações no menu ⋯; Quarentena como filtro.
export function TrainerPractitionersTab({ ctx }: { ctx: AppController }) {
  const {
    currentAdminStudents,
    openPractitionerPinDialog,
    openPractitionerRegistration,
    practitionerModalOpener,
    practitionerRegistrationAccess,
    practitionerSearch,
    practitionerView,
    quarantinedAdminStudents,
    requestPractitionerRemoval,
    restorePractitioner,
    setPractitionerSearch,
    setPractitionerView,
    teachers,
    togglePractitioner,
    trainingLog,
    visibleAdminStudents,
    workoutHistory,
  } = ctx;
  const [shownPins, setShownPins] = useState<Set<string>>(() => new Set());
  const togglePin = (id: string) => setShownPins(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  return (
    <div className="practitioner-management">
                <header className="practitioner-management-header">
                  <div><h2 className="gr-pt">{practitionerView === "current" ? "Todos os praticantes" : "Quarentena"}</h2><small className="gr-mute">{practitionerView === "current" ? `${currentAdminStudents.filter(({item}) => item.active).length} ativos · ${currentAdminStudents.filter(({item}) => !item.active).length} desativados` : "Perfis ocultos, com todos os dados preservados"}</small></div>
                  <div className="practitioner-header-actions"><div className="gr-chips" role="group" aria-label="Filtrar perfis"><button type="button" className="gr-chip" aria-pressed={practitionerView === "current"} onClick={() => setPractitionerView("current")}>Ativos e desativados <b>{currentAdminStudents.length}</b></button><button type="button" className={`gr-chip quarantine-view-button ${practitionerView === "quarantine" ? "active" : ""}`} aria-pressed={practitionerView === "quarantine"} onClick={() => setPractitionerView("quarantine")}>Quarentena <b>{quarantinedAdminStudents.length}</b></button></div>{practitionerView === "current" && canManagePractitionerRegistration(practitionerRegistrationAccess) && <button ref={practitionerModalOpener} type="button" className="primary" onClick={() => openPractitionerRegistration()}>+ Novo praticante</button>}</div>
                </header>
                {practitionerView === "current" ? <>
                  <div className="practitioner-search"><label htmlFor="practitioner-search-input">Buscar praticantes por nome</label><div><input id="practitioner-search-input" type="search" value={practitionerSearch} onChange={event => setPractitionerSearch(event.target.value)} placeholder="Digite um nome" />{practitionerSearch && <button type="button" className="secondary" onClick={() => setPractitionerSearch("")}>Limpar busca</button>}</div><small role="status">{practitionerSearch ? `${visibleAdminStudents.length} resultados de ${currentAdminStudents.length} perfis` : `${currentAdminStudents.length} perfis no total`}</small></div>
                  <p className="list-heading gr-mute gr-xs">Remover envia o perfil para a quarentena, com os dados preservados.</p>
                  {visibleAdminStudents.length ? visibleAdminStudents.map(({item,index}) => { const counselor=teachers.find(teacher=>teacher.practitionerIds.includes(item.id)); const age=practitionerAge(item.birthDate); return <article className={`management-row practitioner-detail-row ${item.active ? "" : "inactive"}`} key={item.id}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="practitioner-row-identity"><strong>{item.name}</strong><small>{item.className} · Nível {item.level} · {(item.xpBalance || 0).toLocaleString("pt-BR")} XP · {counselor?.name || "Sem Conselheiro"}</small><small>{item.birthDate ? `${formatCivilBirthDate(item.birthDate)} · ${age} anos` : "Nascimento não informado"}</small></div><div className="practitioner-row-meta"><span className="pin-readout"><small>PIN</small><b aria-label={shownPins.has(item.id) ? `PIN ${item.pin}` : "PIN oculto"}>{shownPins.has(item.id) ? item.pin : "••••"}</b><button type="button" className="gr-link" aria-pressed={shownPins.has(item.id)} aria-label={`${shownPins.has(item.id) ? "Ocultar" : "Mostrar"} PIN de ${item.name}`} onClick={() => togglePin(item.id)}>{shownPins.has(item.id) ? "ocultar" : "mostrar"}</button></span><span className="status gr-chip state">{item.active ? "Ativo" : "Desativado"}</span></div><div className="practitioner-row-actions"><button type="button" className="secondary" aria-label={`Editar dados de ${item.name}`} onClick={() => openPractitionerRegistration(item)}>Editar</button><MoreMenu label={`Mais ações para ${item.name}`} className="practitioner-row-action-group">{item.active && <button type="button" className="secondary" aria-label={`Editar PIN de ${item.name}`} onClick={event => openPractitionerPinDialog(item,event.currentTarget)}>Editar PIN</button>}<button type="button" className="secondary" aria-label={`${item.active ? "Desativar" : "Reativar"} ${item.name}`} onClick={() => togglePractitioner(index)}>{item.active ? "Desativar" : "Reativar"}</button><button type="button" className="remove-button gr-danger" aria-label={`Remover praticante ${item.name}`} title="Enviar para a quarentena" onClick={() => requestPractitionerRemoval(index,"quarantine")}>Remover</button></MoreMenu></div></article> }) : <div className="quarantine-empty"><span>◇</span><strong>{practitionerSearch ? "Nenhum praticante encontrado" : "Nenhum praticante cadastrado"}</strong>{practitionerSearch && <small>Revise o nome digitado ou limpe a busca.</small>}</div>}
                </> : <>
                  <div className="quarantine-explainer"><span aria-hidden="true">▣</span><div><strong>Área de proteção</strong><small>Os praticantes daqui não aparecem na seleção, no ranking nem nas prescrições. Restaure o perfil ou faça a exclusão definitiva.</small></div></div>
                  {quarantinedAdminStudents.length ? <div className="quarantine-list">{quarantinedAdminStudents.map(({item,index}) => { const workouts=(trainingLog[item.name] || []).length; const records=(workoutHistory[item.name] || []).length; return <article className="quarantine-card" key={`${item.name}-${index}`}><GameAvatar className={item.className} gender={item.avatarGender} level={item.level} size="tiny" /><div className="quarantine-person"><span className="gr-chip state">Em quarentena</span><strong>{item.name}</strong><small>{item.className} · Nível {item.level}</small></div><div className="quarantine-stats"><span><b>{workouts}</b> treinos</span><span><b>{(workouts*200).toLocaleString("pt-BR")}</b> XP</span><span><b>{records}</b> registros</span></div><div className="quarantine-actions"><button type="button" className="restore-practitioner-button" onClick={() => restorePractitioner(index)}>Restaurar perfil</button><button type="button" className="remove-button" aria-label={`Remover definitivamente ${item.name}`} onClick={() => requestPractitionerRemoval(index,"permanent")}>Remover definitivamente</button></div></article> })}</div> : <div className="quarantine-empty"><span>◇</span><strong>A quarentena está vazia</strong><small>Nenhum perfil está aguardando decisão.</small></div>}
                </>}
              </div>
  );
}
