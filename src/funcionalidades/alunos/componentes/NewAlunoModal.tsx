"use client";

import { GameAvatar } from "../../gamificacao/componentes/GameAvatar";
import { AVATAR_VARIANTES, resolveAvatarClass } from "../../gamificacao/catalogo-avatares.mjs";
import { ALUNO_APELIDO_MAX_LENGTH, canManageCadastroAluno, validTreinadores } from "../cadastro-aluno.mjs";
import { alunoComMesmoNome } from "../chave-aluno.mjs";
import { treinoClasses } from "../../../compartilhado/armazenamento/dados-iniciais";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Formulário de cadastro/edição de praticante (nome, apelido opcional, classe, Avatar 1/2, Treinador).
// Sem data de nascimento nem gênero (LGPD, A1/A2).
export function NewAlunoModal({ ctx }: { ctx: AppController }) {
  const {
    addAluno,
    adminAlunos,
    closeCadastroAluno,
    alunoDraft,
    alunoFormErrors,
    alunoNomeInput,
    cadastroAlunoAccess,
    alunoSaving,
    setAlunoDraft,
    showNewAluno,
    treinadores,
  } = ctx;
  if (!(showNewAluno && canManageCadastroAluno(cadastroAlunoAccess))) return null;
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) closeCadastroAluno(); }}>
          <section className="practitioner-modal" role="dialog" aria-modal="true" aria-labelledby="practitioner-form-title">
            <button type="button" className="modal-close" aria-label="Fechar cadastro" disabled={alunoSaving} onClick={closeCadastroAluno}>×</button>
            <p className="eyebrow">Gestão de perfis</p>
            <h2 id="practitioner-form-title">{alunoDraft.id ? "Editar praticante" : "Novo praticante"}</h2>
            <form className="practitioner-form" onSubmit={addAluno} noValidate>
              <div className="practitioner-form-grid"><div className="practitioner-form-data">
              <label>Nome completo *<input ref={alunoNomeInput} maxLength={120} value={alunoDraft.name} onChange={e => setAlunoDraft({...alunoDraft,name:e.target.value})} aria-invalid={Boolean(alunoFormErrors.name)} />{alunoFormErrors.name && <small className="field-error">{alunoFormErrors.name}</small>}{!alunoFormErrors.name && alunoComMesmoNome(adminAlunos, alunoDraft.name, alunoDraft.id) && <small className="field-note" role="status">Já existe um aluno com este nome.</small>}</label>
              <label>Apelido (opcional)<input maxLength={ALUNO_APELIDO_MAX_LENGTH} value={alunoDraft.nickname || ""} onChange={e => setAlunoDraft({...alunoDraft,nickname:e.target.value})} aria-invalid={Boolean(alunoFormErrors.nickname)} />{alunoFormErrors.nickname && <small className="field-error">{alunoFormErrors.nickname}</small>}</label>
              <label>PIN *<input inputMode="numeric" autoComplete="off" maxLength={4} value={alunoDraft.pin} onChange={e => setAlunoDraft({...alunoDraft,pin:e.target.value.replace(/\D/g,"").slice(0,4)})} aria-invalid={Boolean(alunoFormErrors.pin)} />{alunoFormErrors.pin && <small className="field-error">{alunoFormErrors.pin}</small>}</label>
              <label>Treinador vinculado<select value={alunoDraft.counselorId} onChange={e => setAlunoDraft({...alunoDraft,counselorId:e.target.value})}><option value="">Sem vínculo</option>{validTreinadores(treinadores).map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select>{alunoFormErrors.counselorId && <small className="field-error">{alunoFormErrors.counselorId}</small>}</label>
              </div><div className="practitioner-form-identity">
              <label>Classe *<select value={alunoDraft.className} onChange={e=>setAlunoDraft({...alunoDraft,className:e.target.value})} aria-invalid={Boolean(alunoFormErrors.className)}>{treinoClasses.map(className=>{const option=resolveAvatarClass(className)!;const incompatible=!option.variants.includes(alunoDraft.avatarVariant);return <option key={option.id} value={className} disabled={incompatible}>{className}{incompatible ? " — somente Avatar 1" : ""}</option>})}</select>{alunoFormErrors.className && <small className="field-error">{alunoFormErrors.className}</small>}</label>
              <fieldset className="avatar-choice"><legend>Avatar *</legend>{AVATAR_VARIANTES.map(({ id: variante, label }) => {const incompatible=!resolveAvatarClass(alunoDraft.className)?.variants.includes(variante);return <button type="button" key={variante} disabled={incompatible} title={incompatible ? `${alunoDraft.className} está disponível somente no Avatar 1.` : undefined} className={alunoDraft.avatarVariant === variante ? "selected" : ""} aria-pressed={alunoDraft.avatarVariant === variante} onClick={() => setAlunoDraft({...alunoDraft,avatarVariant:variante as "a"|"b"})}><span className="avatar-choice-visual"><GameAvatar className={alunoDraft.className} variante={variante} level={alunoDraft.id ? adminAlunos.find(item=>item.id===alunoDraft.id)?.level : 1} size="small" /></span><span className="avatar-choice-copy"><strong>{label}</strong><small>{incompatible ? "Indisponível para esta classe" : alunoDraft.className}</small></span></button>})}</fieldset>
              {alunoFormErrors.avatarVariant && <p className="field-error" role="alert">{alunoFormErrors.avatarVariant}</p>}
              </div></div>
              {!alunoDraft.id && <p className="practitioner-initial-state">Início: Aprendiz · nível 1 · 0 pontos · PIN 0000</p>}
              {alunoFormErrors.form && <p className="history-notice" role="alert">{alunoFormErrors.form}</p>}
              <div className="form-actions"><button type="button" className="secondary" disabled={alunoSaving} onClick={closeCadastroAluno}>Cancelar</button><button className="primary" type="submit" disabled={alunoSaving}>{alunoSaving ? "Salvando…" : "Salvar praticante"}</button></div>
            </form>
          </section>
        </div>
  );
}
