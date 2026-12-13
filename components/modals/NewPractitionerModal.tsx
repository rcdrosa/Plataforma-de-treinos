"use client";

import { GameAvatar } from "../shared/GameAvatar";
import { resolveAvatarClass } from "../../app/avatar-catalog.mjs";
import { canManagePractitionerRegistration, civilToday, validCounselors } from "../../app/practitioner-registration.mjs";
import { trainingClasses } from "../../lib/seed-data";
import type { AppController } from "../../app/hooks/use-app-controller";

// Formulário de cadastro/edição de praticante (nome, classe, nascimento, Conselheiro).
export function NewPractitionerModal({ ctx }: { ctx: AppController }) {
  const {
    addStudent,
    adminStudents,
    closePractitionerRegistration,
    practitionerDraft,
    practitionerFormErrors,
    practitionerNameInput,
    practitionerRegistrationAccess,
    practitionerSaving,
    setPractitionerDraft,
    showNewPractitioner,
    teachers,
  } = ctx;
  if (!(showNewPractitioner && canManagePractitionerRegistration(practitionerRegistrationAccess))) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closePractitionerRegistration(); }}>
          <section className="practitioner-modal" role="dialog" aria-modal="true" aria-labelledby="practitioner-form-title">
            <button type="button" className="modal-close" aria-label="Fechar cadastro" disabled={practitionerSaving} onClick={closePractitionerRegistration}>×</button>
            <p className="eyebrow">Gestão de perfis</p>
            <h2 id="practitioner-form-title">{practitionerDraft.id ? "Editar praticante" : "Novo praticante"}</h2>
            <form className="practitioner-form" onSubmit={addStudent} noValidate>
              <div className="practitioner-form-grid"><div className="practitioner-form-data">
              <label>Nome completo *<input ref={practitionerNameInput} maxLength={120} value={practitionerDraft.name} onChange={e => setPractitionerDraft({...practitionerDraft,name:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.name)} />{practitionerFormErrors.name && <small className="field-error">{practitionerFormErrors.name}</small>}</label>
              <label>Data de nascimento *<input type="date" max={civilToday()} value={practitionerDraft.birthDate} onClick={event=>event.currentTarget.showPicker?.()} onChange={e => setPractitionerDraft({...practitionerDraft,birthDate:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.birthDate)} />{practitionerFormErrors.birthDate && <small className="field-error">{practitionerFormErrors.birthDate}</small>}</label>
              <label>PIN *<input inputMode="numeric" autoComplete="off" maxLength={4} value={practitionerDraft.pin} onChange={e => setPractitionerDraft({...practitionerDraft,pin:e.target.value.replace(/\D/g,"").slice(0,4)})} aria-invalid={Boolean(practitionerFormErrors.pin)} />{practitionerFormErrors.pin && <small className="field-error">{practitionerFormErrors.pin}</small>}</label>
              <label>Conselheiro vinculado<select value={practitionerDraft.counselorId} onChange={e => setPractitionerDraft({...practitionerDraft,counselorId:e.target.value})}><option value="">Sem vínculo</option>{validCounselors(teachers).map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select>{practitionerFormErrors.counselorId && <small className="field-error">{practitionerFormErrors.counselorId}</small>}</label>
              </div><div className="practitioner-form-identity">
              <label>Classe *<select value={practitionerDraft.className} onChange={e=>setPractitionerDraft({...practitionerDraft,className:e.target.value})} aria-invalid={Boolean(practitionerFormErrors.className)}>{trainingClasses.map(className=>{const option=resolveAvatarClass(className)!;const incompatible=practitionerDraft.avatarGender==="male"&&!option.genders.includes("male");return <option key={option.id} value={className} disabled={incompatible}>{className}{incompatible ? " — somente feminino" : ""}</option>})}</select>{practitionerFormErrors.className && <small className="field-error">{practitionerFormErrors.className}</small>}</label>
              <fieldset className="avatar-choice"><legend>Gênero *</legend>{(["female","male"] as const).map(gender => {const incompatible=!resolveAvatarClass(practitionerDraft.className)?.genders.includes(gender);return <button type="button" key={gender} disabled={incompatible} title={incompatible ? "Cunhã está disponível somente com o gênero feminino." : undefined} className={practitionerDraft.avatarGender === gender ? "selected" : ""} aria-pressed={practitionerDraft.avatarGender === gender} onClick={() => setPractitionerDraft({...practitionerDraft,avatarGender:gender})}><span className="avatar-choice-visual"><GameAvatar className={practitionerDraft.className} gender={gender} level={practitionerDraft.id ? adminStudents.find(item=>item.id===practitionerDraft.id)?.level : 1} size="small" /></span><span className="avatar-choice-copy"><strong>{gender === "female" ? "Feminino" : "Masculino"}</strong><small>{incompatible ? "Indisponível para esta classe" : practitionerDraft.className}</small></span></button>})}</fieldset>
              {practitionerFormErrors.avatarGender && <p className="field-error" role="alert">{practitionerFormErrors.avatarGender}</p>}
              </div></div>
              {!practitionerDraft.id && <p className="practitioner-initial-state">Início: Aprendiz · nível 1 · 0 XP · PIN 0000</p>}
              {practitionerFormErrors.form && <p className="history-notice" role="alert">{practitionerFormErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" disabled={practitionerSaving} onClick={closePractitionerRegistration}>Cancelar</button><button className="primary" type="submit" disabled={practitionerSaving}>{practitionerSaving ? "Salvando…" : "Salvar praticante"}</button></div>
            </form>
          </section>
        </div>
  );
}
