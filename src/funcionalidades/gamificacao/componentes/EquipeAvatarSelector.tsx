"use client";
import { useEffect, useRef, useState } from "react";
import { activeEquipeAvatars, treinadorAvatarPath, DEFAULT_ADMINISTRADOR_AVATAR } from "../catalogo-avatares-equipe.mjs";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
type Role = "guild-master" | "counselor";
export function EquipeAvatarSelector({ role, currentPath, onConfirm, title }: { role:Role; currentPath:string; onConfirm:(path:string,id:string)=>void; title:string }) {
  const [pendingId, setPendingId] = useState<string|null>(null);
  const opener = useRef<HTMLButtonElement|null>(null);
  const cancelButton = useRef<HTMLButtonElement|null>(null);
  const confirmButton = useRef<HTMLButtonElement|null>(null);
  const avatars = activeEquipeAvatars(role);
  const pending = avatars.find(item=>item.id===pendingId);
  const fallback = role === "guild-master" ? DEFAULT_ADMINISTRADOR_AVATAR : treinadorAvatarPath(currentPath);
  const close = () => { setPendingId(null); requestAnimationFrame(()=>opener.current?.focus()); };
  useEffect(()=>{
    if(!pendingId)return;
    cancelButton.current?.focus();
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){event.preventDefault();close();}
      if(event.key==="Tab"&&cancelButton.current&&confirmButton.current){
        if(event.shiftKey&&document.activeElement===cancelButton.current){event.preventDefault();confirmButton.current.focus();}
        else if(!event.shiftKey&&document.activeElement===confirmButton.current){event.preventDefault();cancelButton.current.focus();}
      }
    };
    document.addEventListener("keydown",onKey);
    return()=>document.removeEventListener("keydown",onKey);
  },[pendingId]);
  return <section className="team-avatar-selector" aria-label={title}>
    <h3>{title}</h3>
    <div className="team-avatar-options">{avatars.map(item=><button type="button" key={item.id} className={currentPath===item.path?"selected":""} aria-label={`Escolher avatar ${item.label}`} aria-pressed={currentPath===item.path} onClick={event=>{opener.current=event.currentTarget;setPendingId(item.id);}}><img src={assetUrl(item.path)} alt="" onError={event=>{if(!event.currentTarget.src.endsWith(fallback))event.currentTarget.src=fallback;}}/><strong>{item.label}</strong>{currentPath===item.path&&<small>Em uso</small>}</button>)}</div>
    {pending&&<div className="modal-backdrop team-avatar-confirm-backdrop"><section role="alertdialog" aria-modal="true" aria-labelledby="team-avatar-confirm-title" className="team-avatar-confirm"><h3 id="team-avatar-confirm-title">Deseja usar este avatar?</h3><p>{pending.label}</p><img src={assetUrl(pending.path)} alt={`Avatar ${pending.label}`}/><div><button ref={cancelButton} type="button" className="secondary" onClick={close}>Cancelar</button><button ref={confirmButton} type="button" className="primary" onClick={()=>{onConfirm(pending.path,pending.id);close();}}>Confirmar avatar</button></div></section></div>}
  </section>;
}
