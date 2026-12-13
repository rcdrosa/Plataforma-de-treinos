"use client";

import { useEffect,useRef } from "react";
import { formatAchievementNotificationCivilDate } from "../../app/achievement-notifications.mjs";
import { AchievementEmblem,type AchievementEmblemModel } from "./AchievementEmblem";
import { SpecialAchievementBlobImage } from "./SpecialAchievementBlobImage";

export type AchievementNotificationView={
  eventId:string;source:"automatic"|"special";sourceId:string;name:string;description:string;detail:string;originLabel:string;
  acquisitionCivilDate:string;xpBonus?:number;emblem?:AchievementEmblemModel;imageBlob?:Blob;
};

type CompletionXp={workout:number;achievements:number;total:number};

export function AchievementNotificationDialog({items,busy=false,completionXp,onAcknowledge,onOpenGallery,onDefer}:{items:AchievementNotificationView[];busy?:boolean;completionXp?:CompletionXp;onAcknowledge:()=>void;onOpenGallery:()=>void;onDefer:()=>void}){
  const dialogRef=useRef<HTMLElement>(null),returnFocus=useRef<HTMLElement|null>(null);
  useEffect(()=>{if(!items.length)return;returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;const frame=requestAnimationFrame(()=>dialogRef.current?.querySelector<HTMLElement>('[tabindex="0"],button')?.focus());return()=>{cancelAnimationFrame(frame);returnFocus.current?.focus();};},[items.length]);
  useEffect(()=>{if(!items.length)return;const key=(event:KeyboardEvent)=>{
    if(event.key==="Escape"&&!completionXp&&!busy){event.preventDefault();onDefer();return;}
    if(event.key!=="Tab"||!dialogRef.current)return;
    const focusable=[...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),[href],input:not([disabled]),[tabindex]:not([tabindex="-1"])')];if(!focusable.length)return;
    const first=focusable[0],last=focusable.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key);},[items.length,onDefer,completionXp,busy]);
  if(!items.length)return null;
  return <div className="modal-backdrop achievement-notification-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy&&!completionXp)onDefer();}}>
    <section ref={dialogRef} className="achievement-notification-dialog" role="dialog" aria-modal="true" aria-labelledby="achievement-notification-title" aria-describedby={completionXp?"achievement-notification-summary":undefined}>
      {!completionXp&&<button type="button" className="modal-close" aria-label="Fechar e deixar conquistas para depois" disabled={busy} onClick={onDefer}>&times;</button>}
      <header><p className="eyebrow">Novos marcos registrados</p><h2 id="achievement-notification-title">{items.length===1?"Conquista desbloqueada":"Conquistas desbloqueadas"}</h2><strong>{items.length} {items.length===1?"conquista recebida":"conquistas recebidas"}</strong></header>
      {completionXp&&<div id="achievement-notification-summary" className="achievement-notification-summary"><span>Treino: +{completionXp.workout.toLocaleString("pt-BR")} XP</span><span>Conquistas: +{completionXp.achievements.toLocaleString("pt-BR")} XP</span><strong>Total: +{completionXp.total.toLocaleString("pt-BR")} XP</strong></div>}
      <ol className="achievement-notification-list" tabIndex={0} aria-label="Todas as conquistas recebidas">{items.map(item=><li className="achievement-notification-item" key={item.eventId}>
        <div className="achievement-notification-emblem">{item.source==="special"&&item.imageBlob?<SpecialAchievementBlobImage blob={item.imageBlob} alt={`Emblema de ${item.name}`} sizes="(max-width: 520px) 34vw, 140px"/>:item.emblem?<AchievementEmblem emblem={item.emblem} size="detail" priority/>:<span aria-label="Imagem temporariamente indispon&iacute;vel">&#9671;</span>}</div>
        <div className="achievement-notification-copy"><small>{item.detail}</small><h3>{item.name}</h3><p>{item.description}</p>{item.xpBonus?<strong>+{item.xpBonus.toLocaleString("pt-BR")} XP</strong>:null}<time dateTime={item.acquisitionCivilDate}>{formatAchievementNotificationCivilDate(item.acquisitionCivilDate)}</time><em>{item.originLabel}</em></div>
      </li>)}</ol>
      <footer>{!completionXp&&<button type="button" className="secondary" disabled={busy} onClick={onOpenGallery}>Ver na Galeria</button>}<button type="button" className="primary" disabled={busy} onClick={onAcknowledge}>{busy?"Confirmando\u2026":completionXp?"Confirmar conquistas e fechar treino":"Confirmar conquistas"}</button></footer>
    </section>
  </div>;
}
