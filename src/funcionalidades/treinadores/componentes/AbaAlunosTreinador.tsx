"use client";

import { useState } from "react";
import { GameAvatar } from "../../gamificacao/componentes/GameAvatar";
import { MoreMenu } from "../../../compartilhado/ui/MoreMenu";
import { canManageCadastroAluno } from "../../alunos/cadastro-aluno.mjs";
import type { AppController } from "../../../app/hooks/use-app-controller";

// Aba Praticantes: lista densa (PIN mascarado com "mostrar"), Editar visível e as demais ações no menu ⋯; Arquivados como filtro.
// C11: um só estado fora da lista ("Arquivar"); não há mais "Desativar". "Excluir de vez" só dentro dos Arquivados.
export function AbaAlunosTreinador({ ctx }: { ctx: AppController }) {
  const {
    currentAdminAlunos,
    openAlunoPinDialog,
    openCadastroAluno,
    alunoModalOpener,
    cadastroAlunoAccess,
    alunoSearch,
    alunoView,
    quarentenadoAdminAlunos,
    requestRemocaoAluno,
    alunoPodeApagarSemRegistro,
    requestApagarSemRegistro,
    restoreAluno,
    setAlunoSearch,
    setAlunoView,
    treinadores,
    registroFrequencia,
    visibleAdminAlunos,
    historicoTreinos,
  } = ctx;
  const [shownPins, setShownPins] = useState<Set<string>>(() => new Set());
  const togglePin = (id: string) => setShownPins(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  return (
    <div className="practitioner-management">
                <header className="practitioner-management-header">
                  <div><h2 className="gr-pt">{alunoView === "current" ? "Todos os praticantes" : "Alunos arquivados"}</h2><small className="gr-mute">{alunoView === "current" ? `${currentAdminAlunos.length} ativos` : "Fora da escolha de perfil, com todos os dados guardados"}</small></div>
                  <div className="practitioner-header-actions"><div className="gr-chips" role="group" aria-label="Filtrar perfis"><button type="button" className="gr-chip" aria-pressed={alunoView === "current"} onClick={() => setAlunoView("current")}>Ativos <b>{currentAdminAlunos.length}</b></button><button type="button" className={`gr-chip quarantine-view-button ${alunoView === "quarantine" ? "active" : ""}`} aria-pressed={alunoView === "quarantine"} onClick={() => setAlunoView("quarantine")}>Arquivados <b>{quarentenadoAdminAlunos.length}</b></button></div>{alunoView === "current" && canManageCadastroAluno(cadastroAlunoAccess) && <button ref={alunoModalOpener} type="button" className="primary" onClick={() => openCadastroAluno()}>+ Novo praticante</button>}</div>
                </header>
                {alunoView === "current" ? <>
                  <div className="practitioner-search"><label htmlFor="practitioner-search-input">Buscar praticantes por nome</label><div><input id="practitioner-search-input" type="search" value={alunoSearch} onChange={event => setAlunoSearch(event.target.value)} placeholder="Digite um nome" />{alunoSearch && <button type="button" className="secondary" onClick={() => setAlunoSearch("")}>Limpar busca</button>}</div><small role="status">{alunoSearch ? `${visibleAdminAlunos.length} resultados de ${currentAdminAlunos.length} perfis` : `${currentAdminAlunos.length} perfis no total`}</small></div>
                  <p className="list-heading gr-mute gr-xs">Arquivar tira o aluno da escolha de perfil e guarda todos os dados.</p>
                  {visibleAdminAlunos.length ? visibleAdminAlunos.map(({item,index}) => { const counselor=treinadores.find(teacher=>teacher.practitionerIds.includes(item.id)); return <article className={`management-row practitioner-detail-row ${item.active ? "" : "inactive"}`} key={item.id}><GameAvatar className={item.className} variante={item.avatarVariant} level={item.level} size="tiny" /><div className="practitioner-row-identity"><strong>{item.name}</strong><small>{item.className} · Nível {item.level} · {(item.xpBalance || 0).toLocaleString("pt-BR")} pontos · {counselor?.name || "Sem Treinador"}</small>{item.nickname && <small>Apelido: {item.nickname}</small>}</div><div className="practitioner-row-meta"><span className="pin-readout"><small>PIN</small><b aria-label={shownPins.has(item.id) ? `PIN ${item.pin}` : "PIN oculto"}>{shownPins.has(item.id) ? item.pin : "••••"}</b><button type="button" className="gr-link" aria-pressed={shownPins.has(item.id)} aria-label={`${shownPins.has(item.id) ? "Ocultar" : "Mostrar"} PIN de ${item.name}`} onClick={() => togglePin(item.id)}>{shownPins.has(item.id) ? "ocultar" : "mostrar"}</button></span><span className="status gr-chip state">Ativo</span></div><div className="practitioner-row-actions"><button type="button" className="secondary" aria-label={`Editar dados de ${item.name}`} onClick={() => openCadastroAluno(item)}>Editar</button><MoreMenu label={`Mais ações para ${item.name}`} className="practitioner-row-action-group">{item.active && <button type="button" className="secondary" aria-label={`Editar PIN de ${item.name}`} onClick={event => openAlunoPinDialog(item,event.currentTarget)}>Editar PIN</button>}<button type="button" className="remove-button gr-danger" aria-label={`Arquivar aluno ${item.name}`} title="Enviar para os arquivados" onClick={() => requestRemocaoAluno(index,"quarantine")}>Arquivar</button>{alunoPodeApagarSemRegistro(item.id) && <button type="button" className="remove-button gr-danger apagar-sem-registro-abrir" aria-label={`Apagar ${item.name} sem deixar registro`} title="Só para aluno que nunca concluiu treino" onClick={() => requestApagarSemRegistro(item.id)}>Apagar sem deixar registro</button>}</MoreMenu></div></article> }) : <div className="quarantine-empty"><span>◇</span><strong>{alunoSearch ? "Nenhum aluno encontrado" : "Nenhum aluno cadastrado."}</strong>{alunoSearch ? <small>Revise o nome digitado ou limpe a busca.</small> : <small>Use Novo aluno para cadastrar o primeiro.</small>}</div>}
                </> : <>
                  <div className="quarantine-explainer"><span aria-hidden="true">▣</span><div><strong>Alunos arquivados</strong><small>Os alunos daqui não aparecem na escolha de perfil, no ranking nem nas prescrições. Restaure o aluno ou exclua de vez: excluir de vez troca o nome por “Aluno removido” e guarda só os treinos, as cargas e a frequência.</small></div></div>
                  {quarentenadoAdminAlunos.length ? <div className="quarantine-list">{quarentenadoAdminAlunos.map(({item,index}) => { const treinos=((Object.hasOwn(registroFrequencia,item.id) ? registroFrequencia[item.id] : undefined) || []).length; const registros=((Object.hasOwn(historicoTreinos,item.id) ? historicoTreinos[item.id] : undefined) || []).length; return <article className="quarantine-card" key={`${item.id}-${index}`}><GameAvatar className={item.className} variante={item.avatarVariant} level={item.level} size="tiny" /><div className="quarantine-person"><span className="gr-chip state">Arquivado</span><strong>{item.name}</strong><small>{item.className} · Nível {item.level}</small></div><div className="quarantine-stats"><span><b>{treinos}</b> treinos</span><span><b>{(treinos*200).toLocaleString("pt-BR")}</b> pontos</span><span><b>{registros}</b> registros</span></div><div className="quarantine-actions"><button type="button" className="restore-practitioner-button" aria-label={`Restaurar ${item.name}`} onClick={() => restoreAluno(index)}>Restaurar</button><button type="button" className="remove-button" aria-label={`Excluir de vez ${item.name}`} onClick={() => requestRemocaoAluno(index,"permanent")}>Excluir de vez</button></div></article> })}</div> : <div className="quarantine-empty"><span>◇</span><strong>Nenhum aluno arquivado</strong><small>Nenhum perfil está aguardando decisão.</small></div>}
                </>}
              </div>
  );
}
