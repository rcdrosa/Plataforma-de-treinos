"use client";

import { useEffect,useRef,useState } from "react";
import { formatAchievementNotificationCivilDate } from "../../app/achievement-notifications.mjs";
import { AchievementEmblem,type AchievementEmblemModel } from "./AchievementEmblem";
import { SpecialAchievementBlobImage } from "./SpecialAchievementBlobImage";

export type AchievementNotificationView={
  eventId:string;source:"automatic"|"special";name:string;description:string;detail:string;originLabel:string;
  acquisitionCivilDate:string;xpBonus?:number;emblem?:AchievementEmblemModel;imageBlob?:Blob;
};

export function AchievementNotificationDialog({items,busy=false,onAcknowledge,onOpenGallery,onDefer}:{items:AchievementNotificationView[];busy?:boolean;onAcknowledge:()=>void;onOpenGallery:()=>void;onDefer:()=>void}){
  const [index,setIndex]=useState(0),dialogRef=useRef<HTMLElement>(null),returnFocus=useRef<HTMLElement|null>(null),safeIndex=Math.min(index,Math.max(0,items.length-1)),item=items[safeIndex];
  useEffect(()=>{if(!items.length)return;returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;const frame=requestAnimationFrame(()=>dialogRef.current?.querySelector<HTMLElement>("button")?.focus());return()=>{cancelAnimationFrame(frame);returnFocus.current?.focus();};},[items.length]);
  useEffect(()=>{if(!items.length)return;const key=(event:KeyboardEvent)=>{
    if(event.key==="Escape"){event.preventDefault();onDefer();return;}
    if(event.key!=="Tab"||!dialogRef.current)return;
    const focusable=[...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),[href],input:not([disabled]),[tabindex]:not([tabindex="-1"])')];if(!focusable.length)return;
    const first=focusable[0],last=focusable.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[items.length,onDefer]);
  if(!item)return null;
  return <div className="modal-backdrop achievement-notification-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)onDefer();}}>
    <section ref={dialogRef} className="achievement-notification-dialog" role="dialog" aria-modal="true" aria-labelledby="achievement-notification-title" aria-describedby="achievement-notification-description">
      <button type="button" className="modal-close" aria-label="Fechar e deixar conquistas para depois" disabled={busy} onClick={onDefer}>×</button>
      <header><p className="eyebrow">NOVO MARCO REGISTRADO</p><h2 id="achievement-notification-title">Conquista desbloqueada</h2>{items.length>1&&<strong aria-label={`Conquista ${safeIndex+1} de ${items.length}`}>{safeIndex+1} de {items.length}</strong>}</header>
      <div className="achievement-notification-emblem">{item.source==="special"&&item.imageBlob?<SpecialAchievementBlobImage blob={item.imageBlob} alt={`Emblema de ${item.name}`} sizes="(max-width: 520px) 46vw, 220px"/>:item.emblem?<AchievementEmblem emblem={item.emblem} size="detail" priority/>:<span aria-label="Imagem temporariamente indisponível">◇</span>}</div>
      <div className="achievement-notification-copy"><small>{item.detail}</small><h3>{item.name}</h3><p id="achievement-notification-description">{item.description}</p>{item.xpBonus?<strong>+{item.xpBonus.toLocaleString("pt-BR")} XP</strong>:null}<time dateTime={item.acquisitionCivilDate}>{formatAchievementNotificationCivilDate(item.acquisitionCivilDate)}</time><em>{item.originLabel}</em></div>
      {items.length>1&&<nav aria-label="Navegar pelas conquistas"><button type="button" className="secondary" disabled={safeIndex===0||busy} onClick={()=>setIndex(value=>Math.max(0,value-1))}>Anterior</button><span>{safeIndex+1} de {items.length}</span><button type="button" className="secondary" disabled={safeIndex===items.length-1||busy} onClick={()=>setIndex(value=>Math.min(items.length-1,value+1))}>Próxima</button></nav>}
      <footer><button type="button" className="secondary" disabled={busy} onClick={onOpenGallery}>Ver na Galeria</button><button type="button" className="primary" disabled={busy} onClick={onAcknowledge}>{busy?"Confirmando…":"Confirmar conquistas"}</button></footer>
    </section>
  </div>;
}
