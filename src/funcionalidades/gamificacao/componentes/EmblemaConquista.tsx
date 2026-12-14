"use client";

import Image from "next/image";
import { useId, useState } from "react";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
export type EmblemaConquistaModel = {
  id:string;
  path:string;
  label:string;
  displayValue:string | null;
  numberingMode:"dynamic_plate" | "embedded_number" | "embedded_year";
  platePosition:{x:number;y:number;maxWidth:number;fontSize:number} | null;
  visualState?:"earned" | "locked" | "current" | "archived";
  earnedAt?:string | null;
  earnedAtLabel?:string | null;
};

const fontSizeFor = (value:string, preferred:number, maxWidth:number) => {
  const estimatedWidth=Math.max(1,value.length)*preferred*0.62;
  return Math.max(52,Math.min(preferred,preferred*(maxWidth/estimatedWidth)));
};

export function EmblemaConquista({emblema,size="card",priority=false}:{emblema:EmblemaConquistaModel;size?:"thumb"|"card"|"detail";priority?:boolean}) {
  const gradientId=`achievement-metal-${useId().replace(/:/g,"")}`;
  const state=emblema.visualState || "locked",position=emblema.platePosition;
  const dynamic=emblema.numberingMode==="dynamic_plate"&&Boolean(position&&emblema.displayValue);
  const fontSize=dynamic&&position?fontSizeFor(emblema.displayValue!,position.fontSize,position.maxWidth):0;
  return <figure className={`achievement-emblem achievement-emblem-${size} is-${state}`} aria-label={`${emblema.label} — ${state==="earned"?"adquirido":state==="archived"?"arquivado":state==="current"?"próximo marco":"bloqueado"}`}>
    <span className="achievement-emblem-art">
      <Image src={assetUrl(emblema.path)} alt="" width={1024} height={1024} sizes={size==="detail"?"(max-width: 680px) 42vw, 180px":"(max-width: 680px) 24vw, 112px"} loading={priority?"eager":"lazy"} priority={priority} decoding="async" unoptimized />
      {dynamic&&position&&<svg className="achievement-emblem-plate" viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7d0"/><stop offset="0.38" stopColor="#f0b55e"/><stop offset="0.72" stopColor="#ad5b24"/><stop offset="1" stopColor="#ffe19a"/></linearGradient></defs>
        <text x={position.x} y={position.y} textAnchor="middle" dominantBaseline="middle" fontSize={fontSize} fontWeight="900" fontFamily="Arial Black, Arial, sans-serif" letterSpacing="-2" fill={`url(#${gradientId})`} stroke="#160b06" strokeWidth="14" paintOrder="stroke fill">{emblema.displayValue}</text>
      </svg>}
    </span>
    {emblema.earnedAt&&<figcaption><time dateTime={emblema.earnedAt}>{emblema.earnedAtLabel}</time></figcaption>}
  </figure>;
}

export function EmblemaConquistaCollection({emblemas,label="Ver emblemas"}:{emblemas:EmblemaConquistaModel[];label?:string}) {
  const [open,setOpen]=useState(false);
  if(!emblemas.length)return null;
  return <section className="achievement-emblem-collection">
    <button type="button" className="secondary achievement-emblem-toggle" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>{open?"Ocultar emblemas":`${label} (${emblemas.length})`}</button>
    {open&&<div className="achievement-emblem-grid">{emblemas.map(emblema=><EmblemaConquista emblema={emblema} key={emblema.id} />)}</div>}
  </section>;
}
