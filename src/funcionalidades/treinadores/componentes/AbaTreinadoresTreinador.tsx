"use client";

import { GameAvatar } from "../../gamificacao/componentes/GameAvatar";
import { EquipeAvatarSelector } from "../../gamificacao/componentes/EquipeAvatarSelector";
import { treinadorAvatarPath } from "../../gamificacao/catalogo-avatares-equipe.mjs";
import { activeTreinadoresForAluno, alunoLinkLabel } from "../perfis-treinador.mjs";
import type { PerfilTreinador } from "../../../compartilhado/tipos/tipos-estado";
import type { AppController } from "../../../app/hooks/use-app-controller";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
import { MoreMenu } from "../../../compartilhado/ui/MoreMenu";
import { rotuloCargoExibicao } from "../../../compartilhado/utilitarios/rotulos-exibicao.mjs";
// Aba Professores (somente Mestre).
export function AbaTreinadoresTreinador({ ctx }: { ctx: AppController }) {
  const {
    activeTreinadores,
    adminAlunos,
    duplicateTreinadorLinks,
    editTreinador,
    treinadoresQuarentenados,
    requestTreinadorAction,
    resetTreinadorDraft,
    saveTreinador,
    setTreinadorDraft,
    setTreinadorView,
    treinadorDraft,
    treinadorNomeRef,
    treinadorView,
    treinadores,
    toggleAlunoTreinador,
  } = ctx;
  return (
    <div className="teacher-section gr-teachers">
                <header className="teacher-management-header"><div><h3 className="gr-pt">{treinadorView === "active" ? "Treinadores ativos" : "Treinadores ocultos"}</h3><small>{treinadorView === "active" ? "Cadastre treinadores e administre seus vínculos." : "Perfis sem acesso, com histórico preservado e vínculos encerrados."}</small></div><div className="teacher-header-actions"><button type="button" className="secondary" onClick={() => { setTreinadorView("active"); resetTreinadorDraft(); }}>+ Novo treinador</button><button type="button" className={`quarantine-view-button ${treinadorView === "quarantine" ? "active" : ""}`} onClick={() => setTreinadorView(treinadorView === "active" ? "quarantine" : "active")}>{treinadorView === "active" ? <>▣ Ocultos <b>{treinadoresQuarentenados.length}</b></> : <>← Voltar aos treinadores</>}</button></div></header>
                {duplicateTreinadorLinks.length > 0 && <p role="alert" className="teacher-link-warning">Vínculos duplicados legados: {duplicateTreinadorLinks.map(item=>item.name).join(", ")}. Resolva editando um dos Treinadores. A prescrição desses praticantes está suspensa até a correção.</p>}
                {treinadorView === "active" ? <div className="teacher-management"><form className="admin-form teacher-form" onSubmit={saveTreinador}>
                  <div><h3 className="gr-pt">{treinadorDraft.id ? "Editar treinador" : "Cadastrar treinador"}</h3><small>Todo perfil é criado com PIN inicial 0000.</small></div>
                  <label>Nome<input ref={treinadorNomeRef} value={treinadorDraft.name} onChange={event => setTreinadorDraft({...treinadorDraft,name:event.target.value})} placeholder="Nome do treinador" required /></label>
                  <label>Forma de apresentação<select value={treinadorDraft.presentation} onChange={event => setTreinadorDraft({...treinadorDraft,presentation:event.target.value})}><option value="Conselheiro">Treinador</option><option value="Conselheira">Treinadora</option></select></label>
                  <EquipeAvatarSelector role="counselor" title="Avatar do Treinador" currentPath={treinadorAvatarPath(treinadorDraft.avatarSrc)} onConfirm={(path)=>setTreinadorDraft({...treinadorDraft,avatarSrc:path})}/>

                  <div className="form-actions">{treinadorDraft.id && <button type="button" className="secondary" onClick={resetTreinadorDraft}>Cancelar</button>}<button className="primary" type="submit">{treinadorDraft.id ? "Salvar treinador" : "Cadastrar treinador"}</button></div>
                </form>
                <fieldset className="teacher-links"><legend>Praticantes vinculados <span>{treinadorDraft.practitionerIds.length ? treinadorDraft.practitionerIds.length + (treinadorDraft.practitionerIds.length === 1 ? " selecionado" : " selecionados") : "Nenhum selecionado"}</span></legend><div className="teacher-card-grid">{adminAlunos.filter(item => item.active && !item.quarantined).map(item => { const selected=treinadorDraft.practitionerIds.includes(item.id); const other=activeTreinadoresForAluno(treinadores,item.id).filter((owner: PerfilTreinador)=>owner.id!==treinadorDraft.id); return <button type="button" key={item.id} className={"teacher-mini-card " + (selected ? "selected " : "") + (other.length ? "assigned" : "")} aria-pressed={selected} onClick={() => toggleAlunoTreinador(item.id)}><GameAvatar className={item.className} genero={item.avatarGender} level={item.level} size="tiny" /><span><strong>{item.name}</strong><small>{item.className} · nível {item.level}</small>{other.length > 0 && <em>Com {other.map((owner: PerfilTreinador)=>owner.name).join(" e ")}</em>}</span><b>{selected ? "✓" : "+"}</b></button> })}</div></fieldset>
                <div className="admin-list teacher-list"><div className="list-heading"><strong>Treinadores cadastrados</strong><small>Ocultar encerra vínculos sem apagar registros</small></div>{activeTreinadores.length ? activeTreinadores.map(teacher => <article className="teacher-row" key={teacher.id}><img src={assetUrl(treinadorAvatarPath(teacher.avatarSrc))} alt="" /><div><strong>{teacher.name}</strong><small>{rotuloCargoExibicao(teacher.presentation)}</small><span>{alunoLinkLabel(teacher.practitionerIds.length)}</span></div><div><button type="button" className="secondary" onClick={() => editTreinador(teacher)}>Editar</button> <MoreMenu label={"Mais ações para "+teacher.name}><button type="button" className="remove-button gr-danger" onClick={() => requestTreinadorAction(teacher.id,"quarantine")}>Mover para os ocultos</button></MoreMenu></div></article>) : <div className="quarantine-empty"><strong>Nenhum treinador ativo</strong><small>Cadastre um novo treinador ou restaure um perfil dos ocultos.</small></div>}</div></div> : <div className="teacher-quarantine-list">{treinadoresQuarentenados.length ? treinadoresQuarentenados.map(teacher => <article className="teacher-quarantine-card" key={teacher.id}><img src={assetUrl(treinadorAvatarPath(teacher.avatarSrc))} alt="" /><div><small className="gr-chip state">Oculto{teacher.quarantinedAt ? ` desde ${new Date(teacher.quarantinedAt).toLocaleDateString("pt-BR")}` : ""}</small><strong>{teacher.name}</strong><span>{rotuloCargoExibicao(teacher.presentation)} · {alunoLinkLabel(teacher.practitionerIds.length,true)}</span></div><footer><button type="button" className="restore-practitioner-button" onClick={() => requestTreinadorAction(teacher.id,"restore")}>Restaurar</button><button type="button" className="remove-button" onClick={() => requestTreinadorAction(teacher.id,"permanent")}>Excluir definitivamente</button></footer></article>) : <div className="quarantine-empty"><span>◇</span><strong>Não há itens ocultos</strong><small>Nenhum treinador está aguardando decisão.</small></div>}</div>}
              </div>
  );
}
