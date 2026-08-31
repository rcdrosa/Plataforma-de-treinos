"use client";
/* eslint-disable @typescript-eslint/no-explicit-any -- registros IndexedDB são validados pelo domínio versionado */

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  canManageSpecialAchievements,
  createSpecialAchievementRepository,
  filterSpecialAchievements,
  validateSpecialAchievementFields,
  validateSpecialAchievementPng,
} from "../../app/special-achievements.mjs";

type Access={role:string;hasManagementPermission:boolean;authenticated:boolean;panelAuthorized:boolean};
type Draft={name:string;edition:string;description:string};
type Pending={action:"create"|"replace"|"archive"|"restore"|"delete";id?:string}|null;
const emptyDraft=():Draft=>({name:"",edition:"",description:""});

function BlobImage({blob,alt,className=""}:{blob:Blob;alt:string;className?:string}) {
  const url=useMemo(()=>URL.createObjectURL(blob),[blob]);
  useEffect(()=>()=>URL.revokeObjectURL(url),[url]);
  return <Image className={className} src={url} alt={alt} width={1024} height={1024} sizes="(max-width: 680px) 42vw, 180px" unoptimized/>;
}

export function SpecialAchievementLibrary({access}:{access:Access}) {
  const authorized=canManageSpecialAchievements(access),repository=useMemo(()=>createSpecialAchievementRepository(),[]),busyRef=useRef(false);
  const [records,setRecords]=useState<any[]>([]),[incompatible,setIncompatible]=useState<any[]>([]),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  const [search,setSearch]=useState(""),[status,setStatus]=useState(""),[mode,setMode]=useState<"create"|"detail"|"edit"|null>(null),[selectedId,setSelectedId]=useState<string|null>(null);
  const [draft,setDraft]=useState<Draft>(emptyDraft),[image,setImage]=useState<any>(null),[replacement,setReplacement]=useState<any>(null),[imageError,setImageError]=useState(""),[pending,setPending]=useState<Pending>(null),[deleteName,setDeleteName]=useState("");
  const selected=records.find(item=>item.id===selectedId)||null,visible=filterSpecialAchievements(records,{search,status});
  const load=useCallback(async()=>{if(!authorized)return;setLoading(true);try{const result=await repository.list({access});setRecords(result.records);setIncompatible(result.incompatible);setNotice("");}catch(error:any){setNotice(error?.code==="schema-future"?"Existe uma versão futura do armazenamento. Os dados foram preservados.":"Não foi possível abrir as conquistas especiais. Nenhum dado foi alterado.");}finally{setLoading(false);}},[access,authorized,repository]);
  useEffect(()=>{queueMicrotask(()=>void load());},[load]);
  const close=useCallback((force=false)=>{if(busyRef.current&&!force)return;setMode(null);setPending(null);setSelectedId(null);setImage(null);setReplacement(null);setImageError("");setDeleteName("");},[]);
  useEffect(()=>{if(!mode&&!pending)return;const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();close();}};document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[close,mode,pending]);
  if(!authorized)return null;

  const message=(reason:string)=>({"fields-invalid":"Preencha nome, edição e descrição dentro dos limites.",duplicate:"Já existe uma conquista com este nome e edição.","image-invalid":"Selecione um PNG oficial válido.",unchanged:"Nenhuma alteração para salvar.","confirmation-required":"A confirmação informada não é válida.","ever-granted":"Uma conquista já concedida não pode ser excluída.","record-incompatible":"O registro incompatível foi preservado sem alterações."}[reason]||"Não foi possível concluir a operação. Nenhum dado foi alterado.");
  const run=async(operation:()=>Promise<any>,after:()=>void)=>{if(busyRef.current)return;busyRef.current=true;setBusy(true);try{const result=await operation();if(!result?.applied){setNotice(message(result?.reason));return;}await load();setNotice("Alteração salva no armazenamento especial.");after();}catch{setNotice("A persistência falhou. O cadastro e o emblema anterior permaneceram intactos.");}finally{busyRef.current=false;setBusy(false);}};
  const chooseImage=async(file:File|undefined,target:"create"|"replace")=>{if(!file)return;setImageError("");const result=await validateSpecialAchievementPng(file);if(!result.valid){const reason=String(result.reason||"");setImageError(({"file-invalid":"Escolha um arquivo PNG.","mime-invalid":"O MIME deve ser image/png.","size-invalid":"O arquivo deve ter no máximo 5 MB.","signature-invalid":"O arquivo não possui assinatura PNG válida.","decode-invalid":"O PNG não pôde ser decodificado.","dimensions-invalid":"O emblema deve medir exatamente 1024 × 1024.","transparency-required":"O PNG precisa possuir transparência real."} as Record<string,string>)[reason]||"Emblema inválido.");if(target==="create")setImage(null);else setReplacement(null);return;}if(target==="create")setImage(result.image);else setReplacement(result.image);};
  const openCreate=()=>{setDraft(emptyDraft());setImage(null);setImageError("");setMode("create");setSelectedId(null);setNotice("");};
  const openDetail=(record:any)=>{setSelectedId(record.id);setMode("detail");setReplacement(null);setImageError("");setNotice("");};
  const beginEdit=()=>{if(!selected)return;setDraft({name:selected.name,edition:selected.edition,description:selected.description});setReplacement(null);setImageError("");setMode("edit");};
  const requestCreate=()=>{const fields=validateSpecialAchievementFields(draft);if(!fields.valid){setNotice("Preencha nome, edição e descrição dentro dos limites.");return;}if(!image){setNotice("Selecione e valide o emblema oficial.");return;}setPending({action:"create"});};
  const confirm=()=>{
    if(!pending)return;
    if(pending.action==="create")void run(()=>repository.create({access,input:draft,image,confirmed:true}),()=>close(true));
    if(!selected)return;
    if(pending.action==="replace")void run(()=>repository.replaceImage({access,id:selected.id,image:replacement,confirmed:true}),()=>{setPending(null);setReplacement(null);setMode("detail");});
    if(pending.action==="archive")void run(()=>repository.setStatus({access,id:selected.id,status:"archived",confirmed:true}),()=>close(true));
    if(pending.action==="restore")void run(()=>repository.setStatus({access,id:selected.id,status:"active",confirmed:true}),()=>close(true));
    if(pending.action==="delete")void run(()=>repository.remove({access,id:selected.id,confirmed:true,confirmationName:deleteName}),()=>close(true));
  };
  const saveEdit=()=>selected&&void run(()=>repository.edit({access,id:selected.id,input:draft}),()=>setMode("detail"));

  return <section className="special-achievement-library" aria-labelledby="special-achievement-library-title">
    <header className="special-achievement-heading"><div><p className="eyebrow">CADASTRO DO MESTRE</p><h4 id="special-achievement-library-title">Conquistas especiais</h4><p>Eventos cadastrados separadamente das regras automáticas. A concessão ainda não está disponível.</p></div><span><b>{records.length}</b><small>{records.length===1?"cadastro especial":"cadastros especiais"}</small></span></header>
    {notice&&<p className="history-notice" role="status">{notice}</p>}
    {incompatible.length>0&&<p className="special-achievement-warning" role="status">{incompatible.length} registro(s) incompatível(is) foram isolados e preservados sem alterações.</p>}
    <div className="special-achievement-toolbar"><label>Pesquisar<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Nome, descrição ou edição"/></label><label>Estado<select value={status} onChange={event=>setStatus(event.target.value)}><option value="">Ativas e arquivadas</option><option value="active">Ativas</option><option value="archived">Arquivadas</option></select></label><button type="button" className="secondary" onClick={()=>{setSearch("");setStatus("");}}>Limpar filtros</button><button type="button" className="primary" onClick={openCreate}>Nova conquista especial</button></div>
    {loading?<p className="achievement-library-empty">Carregando cadastros especiais…</p>:visible.length?<div className="special-achievement-grid">{visible.map((record:any)=><article className={`special-achievement-card status-${record.status}`} key={record.id}><BlobImage blob={record.imageBlob} alt={`Emblema de ${record.name} — ${record.edition}`}/><div><small>EDIÇÃO {record.edition}</small><h5>{record.name}</h5><p>{record.description}</p><em>{record.status==="active"?"Ativa":"Arquivada"}</em><button type="button" className="secondary" onClick={()=>openDetail(record)}>Visualizar e administrar</button></div></article>)}</div>:<div className="achievement-library-empty"><strong>Nenhuma conquista especial encontrada</strong><small>Cadastre uma nova conquista ou revise os filtros.</small></div>}
    {mode&&<div className="modal-backdrop special-achievement-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)close();}}><section className="special-achievement-modal" role="dialog" aria-modal="true" aria-labelledby="special-achievement-modal-title"><button type="button" className="modal-close" aria-label="Fechar cadastro especial" onClick={()=>close()}>×</button>
      <h3 id="special-achievement-modal-title">{mode==="create"?"Nova conquista especial":mode==="edit"?"Editar conquista especial":selected?.name}</h3>
      {mode==="detail"&&selected?<><BlobImage blob={selected.imageBlob} alt={`Emblema de ${selected.name} — ${selected.edition}`} className="special-achievement-detail-image"/><p><strong>Edição:</strong> {selected.edition}</p><p>{selected.description}</p><dl className="achievement-library-technical"><div><dt>ID técnico</dt><dd><code>{selected.id}</code></dd></div><div><dt>Estado</dt><dd>{selected.status==="active"?"Ativa":"Arquivada"}</dd></div><div><dt>Arquivo</dt><dd>{selected.imageFileName}</dd></div><div><dt>SHA-256</dt><dd><code>{selected.imageSha256}</code></dd></div></dl><div className="achievement-library-actions"><button type="button" className="secondary" onClick={beginEdit}>Editar</button>{selected.status==="active"?<button type="button" className="remove-button" onClick={()=>setPending({action:"archive",id:selected.id})}>Arquivar</button>:<button type="button" className="primary" onClick={()=>setPending({action:"restore",id:selected.id})}>Restaurar</button>}<button type="button" className="remove-button" disabled={selected.everGranted} title={selected.everGranted?"Cadastros já concedidos não podem ser excluídos.":undefined} onClick={()=>{setDeleteName("");setPending({action:"delete",id:selected.id});}}>Excluir definitivamente</button></div></>:<>
        <div className="special-achievement-form"><label>Nome <small>{draft.name.length}/80</small><input maxLength={80} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/></label><label>Edição <small>{draft.edition.length}/40</small><input maxLength={40} value={draft.edition} onChange={event=>setDraft({...draft,edition:event.target.value})}/></label><label>Descrição <small>{draft.description.length}/300</small><textarea maxLength={300} value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})}/></label>{mode==="create"?<label>Emblema oficial PNG<input type="file" accept="image/png,.png" onChange={event=>void chooseImage(event.target.files?.[0],"create")}/><small>1024 × 1024, transparente, máximo de 5 MB.</small></label>:<label>Substituir emblema<input type="file" accept="image/png,.png" onChange={event=>void chooseImage(event.target.files?.[0],"replace")}/><small>A substituição exige confirmação separada.</small></label>}</div>
        {imageError&&<p className="special-achievement-error" role="alert">{imageError}</p>}{(mode==="create"?image:replacement)&&<div className="special-achievement-preview"><BlobImage blob={(mode==="create"?image:replacement).blob} alt="Prévia do emblema selecionado"/><small>Prévia validada · SHA-256 {(mode==="create"?image:replacement).sha256}</small></div>}
        <div className="achievement-library-actions"><button type="button" className="secondary" onClick={mode==="edit"?()=>setMode("detail"):()=>close()}>Cancelar</button>{mode==="edit"&&replacement&&<button type="button" className="secondary" onClick={()=>setPending({action:"replace",id:selected?.id})}>Confirmar substituição do emblema</button>}<button type="button" className="primary" disabled={busy} onClick={mode==="create"?requestCreate:saveEdit}>{busy?"Salvando…":mode==="create"?"Revisar cadastro":"Salvar edição"}</button></div>
      </>}
    </section></div>}
    {pending&&<div className="modal-backdrop achievement-library-confirm"><section role="alertdialog" aria-modal="true" aria-labelledby="special-achievement-confirm-title"><h3 id="special-achievement-confirm-title">{pending.action==="create"?"Confirmar cadastro":pending.action==="replace"?"Substituir emblema":pending.action==="archive"?"Arquivar conquista":pending.action==="restore"?"Restaurar conquista":"Excluir definitivamente"}</h3><p>{pending.action==="create"?"O cadastro e os bytes originais do PNG serão gravados juntos no armazenamento especial.":pending.action==="replace"?"O novo PNG substituirá atomicamente o emblema anterior após repetir todas as validações.":pending.action==="delete"?"Esta exclusão é permanente e só é permitida porque a conquista nunca foi concedida.":"O cadastro manterá o mesmo ID e todos os metadados."}</p>{pending.action==="delete"&&selected&&<label>Digite o nome da conquista<input value={deleteName} onChange={event=>setDeleteName(event.target.value)} autoComplete="off"/></label>}<div><button type="button" className="secondary" disabled={busy} onClick={()=>setPending(null)}>Cancelar</button><button type="button" className="primary" disabled={busy} onClick={confirm}>{busy?"Processando…":"Confirmar"}</button></div></section></div>}
  </section>;
}
