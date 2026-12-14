"use client";
import {useEffect,useRef} from "react";
import {pastedPin,pinBackspaceAt,pinDigitAt} from "../../funcionalidades/alunos/acesso-assistido-perfil.mjs";

type PinFieldsProps={value:string;onChange:(value:string)=>void;onSubmit:(value:string)=>void;error?:string|boolean;disabled?:boolean;variant?:"main"|"compact";label:string;errorId?:string;autoFocus?:boolean};
const positions=["primeiro número","segundo número","terceiro número","quarto número"];

export function PinFields({value,onChange,onSubmit,error=false,disabled=false,variant="main",label,errorId,autoFocus=false}:PinFieldsProps){
  const fields=useRef<Array<HTMLInputElement|null>>([]);
  const focus=(index:number)=>requestAnimationFrame(()=>fields.current[Math.max(0,Math.min(index,3))]?.focus());
  useEffect(()=>{if(!autoFocus)return;const frame=requestAnimationFrame(()=>fields.current[0]?.focus());return()=>cancelAnimationFrame(frame);},[autoFocus]);
  useEffect(()=>{if(!error)return;const frame=requestAnimationFrame(()=>fields.current[0]?.focus());return()=>cancelAnimationFrame(frame);},[error]);
  function setDigit(index:number,raw:string){const next=pinDigitAt(value,index,raw);if(next===value)return;onChange(next);if(next.length===4)onSubmit(next);else focus(Math.min(index+1,3));}
  function keyDown(index:number,event:React.KeyboardEvent<HTMLInputElement>){if(event.key==="ArrowLeft"){event.preventDefault();focus(index-1);return;}if(event.key==="ArrowRight"){event.preventDefault();focus(index+1);return;}if(event.key==="Backspace"){event.preventDefault();const next=pinBackspaceAt(value,index);onChange(next.value);focus(next.focus);return;}if(event.key==="Enter"){event.preventDefault();if(value.length===4)onSubmit(value);}}
  function paste(event:React.ClipboardEvent<HTMLDivElement>){event.preventDefault();const candidate=pastedPin(event.clipboardData.getData("text"));if(!candidate)return;onChange(candidate);onSubmit(candidate);}
  return <div className={`pin-fields ${variant}`} role="group" aria-label={label} aria-describedby={errorId} onPaste={paste}>{positions.map((position,index)=><input key={position} ref={node=>{fields.current[index]=node}} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={1} value={value[index]||""} disabled={disabled} aria-label={position} aria-invalid={Boolean(error)} onChange={event=>setDigit(index,event.target.value)} onKeyDown={event=>keyDown(index,event)} onFocus={event=>event.currentTarget.select()}/>)}</div>;
}
