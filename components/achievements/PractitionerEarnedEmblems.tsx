"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AchievementEmblem, type AchievementEmblemModel } from "./AchievementEmblem";
import { SpecialAchievementBlobImage } from "./SpecialAchievementBlobImage";

export type AchievementShowcaseItem = {
  id:string;
  category:"special"|"progressive"|"seasonal";
  title:string;
  earnedAt:string;
  earnedAtLabel:string | null;
  emblem:AchievementEmblemModel | null;
  imageBlob?:Blob;
  edition?:string;
  currentLabel:string | null;
  nextLabel:string | null;
  progressPercent:number | null;
  maximum:boolean;
  completedEdition:boolean;
};

export type AchievementShowcaseModel = {visible:boolean;items:AchievementShowcaseItem[]};

export function PractitionerEarnedEmblems({model,onOpenGallery}:{model:AchievementShowcaseModel;onOpenGallery?:()=>void}) {
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const rootRef=useRef<HTMLElement|null>(null);
  const triggerRefs=useRef(new Map<string,HTMLButtonElement>());
  const selected=model.items.find(item=>item.id===selectedId)||null;
  const close=useCallback((restoreFocus=false)=>{
    const trigger=selectedId?triggerRefs.current.get(selectedId):null;
    setSelectedId(null);
    if(restoreFocus)requestAnimationFrame(()=>trigger?.focus());
  },[selectedId]);

  useEffect(()=>{
    if(!selectedId)return;
    const outside=(event:PointerEvent)=>{if(rootRef.current&&!rootRef.current.contains(event.target as Node))close(false);};
    const keyboard=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();close(true);}};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",keyboard);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",keyboard);};
  },[close,selectedId]);

  if(!model.visible)return null;
  const visibleItems=model.items.slice(0,3);
  return <section className="practitioner-earned-emblems" aria-labelledby="practitioner-earned-emblems-title" ref={rootRef}>
    <div className="practitioner-earned-emblems-heading"><h3 id="practitioner-earned-emblems-title">Emblemas recentes</h3>{onOpenGallery&&<button type="button" className="gr-link" onClick={onOpenGallery}>Ver galeria</button>}</div>
    {!model.items.length?<p className="practitioner-earned-emblems-empty gr-mute gr-xs">Nenhum emblema conquistado ainda.</p>:<ul className="practitioner-earned-emblems-grid">
      {visibleItems.map(item=>{
        const open=selectedId===item.id,panelId=`earned-emblem-panel-${item.id.replace(/[^a-zA-Z0-9_-]/g,"-")}`;
        return <li key={item.id} className={`is-${item.category}`}>
          <button type="button" className="practitioner-earned-emblem-button" aria-label={`Ver detalhes de ${item.title}`} aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} onClick={()=>setSelectedId(open?null:item.id)} ref={node=>{if(node)triggerRefs.current.set(item.id,node);else triggerRefs.current.delete(item.id);}}>
            {item.category==="special"&&item.imageBlob?<SpecialAchievementBlobImage blob={item.imageBlob} alt={`Emblema de ${item.title}`} sizes="108px"/>:item.emblem?<AchievementEmblem emblem={item.emblem} size="card" />:null}
          </button>
          {open&&selected&&<div className="practitioner-earned-emblem-panel" id={panelId} role="dialog" aria-modal="false" aria-labelledby={`${panelId}-title`}>
            <button type="button" className="practitioner-earned-emblem-close" aria-label="Fechar detalhes do emblema" onClick={()=>close(true)}>×</button>
            <strong id={`${panelId}-title`}>{selected.title}</strong>
            {selected.category==="special"&&<p>Edição {selected.edition}</p>}
            <p>Conquistado em <time dateTime={selected.earnedAt}>{selected.earnedAtLabel}</time></p>
            {selected.category==="special"?<p>Conquista especial concedida pelo Mestre</p>:selected.completedEdition?<p>Edição concluída</p>:selected.category==="progressive"?<>
              <p>Progresso atual: {selected.currentLabel}</p>
              {selected.maximum?<p>Nível máximo conquistado.</p>:<>
                <p>Próximo nível: {selected.nextLabel}</p>
                <div className="practitioner-earned-emblem-progress" role="progressbar" aria-label={`Progresso de ${selected.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={selected.progressPercent??0}><span style={{width:`${selected.progressPercent??0}%`}} /></div>
              </>}
            </>:null}
          </div>}
        </li>;
      })}
    </ul>}
  </section>;
}
