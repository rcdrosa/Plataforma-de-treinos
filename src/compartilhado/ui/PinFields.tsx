"use client";
import {useEffect,useLayoutEffect,useRef} from "react";
import {pastedPin,pinBackspaceAt,pinDigitAt} from "../../funcionalidades/alunos/acesso-assistido-perfil.mjs";
import {campoDeTexto,digitoDaTecla} from "./teclado-pin.mjs";

type PinFieldsProps={value:string;onChange:(value:string)=>void;onSubmit:(value:string)=>void;error?:string|boolean;disabled?:boolean;variant?:"main"|"compact";label:string;errorId?:string;autoFocus?:boolean};
const positions=["primeiro número","segundo número","terceiro número","quarto número"];

// Teclado (relato R3, 21/12/2026): cada número é tratado no keydown e o foco passa para o próximo campo NA HORA. Antes o
// foco andava no quadro seguinte (requestAnimationFrame): quem digitava rápido mandava a tecla seguinte para o campo que
// já estava cheio (maxLength 1) e o número se perdia ("**__"). O valor atual fica num ref, para que duas teclas antes
// de a tela redesenhar não partam do mesmo valor velho.
// O grupo com autoFocus (o PIN principal da tela) também ouve 0 a 9 (linha de cima e teclado numérico), Backspace e
// Enter quando NENHUM campo está em foco (clique no fundo, foco num botão), menos com o foco numa caixa de texto ou
// lista (ex.: "Registrar erro"), com uma janela por cima, ou com Ctrl/Alt/Meta. A conferência do PIN, o bloqueio por
// tentativas, o PIN de reserva e a troca obrigatória continuam com quem usa o componente (onSubmit), sem mudança.
export function PinFields({value,onChange,onSubmit,error=false,disabled=false,variant="main",label,errorId,autoFocus=false}:PinFieldsProps){
  const fields=useRef<Array<HTMLInputElement|null>>([]);
  const grupo=useRef<HTMLDivElement|null>(null);
  const atual=useRef(value);
  const avisos=useRef({onChange,onSubmit});
  useLayoutEffect(()=>{atual.current=value;},[value]);
  useLayoutEffect(()=>{avisos.current={onChange,onSubmit};});
  const focusNow=(index:number)=>fields.current[Math.max(0,Math.min(index,3))]?.focus();
  const focus=(index:number)=>requestAnimationFrame(()=>focusNow(index));
  // foco no primeiro campo vazio, sem tirar o foco de quem já está nos campos ou numa caixa de texto. Na hora (o grupo é
  // recriado quando o erro some no primeiro número: a sacudida do PinTela usa key) e de novo no quadro seguinte.
  const focarVazio=()=>{const ativo=document.activeElement;if(grupo.current&&ativo&&grupo.current.contains(ativo))return;if(campoDeTexto(ativo))return;focusNow(Math.min(atual.current.length,3));};
  useLayoutEffect(()=>{if(!autoFocus)return;focarVazio();const frame=requestAnimationFrame(focarVazio);return()=>cancelAnimationFrame(frame);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- focarVazio lê só refs
  },[autoFocus]);
  useEffect(()=>{if(!error)return;const frame=requestAnimationFrame(()=>focusNow(Math.min(atual.current.length,3)));return()=>cancelAnimationFrame(frame);},[error]);
  function mudar(next:string){atual.current=next;avisos.current.onChange(next);}
  function digito(index:number,raw:string){const next=pinDigitAt(atual.current,index,raw);if(next===atual.current)return;mudar(next);if(next.length===4)avisos.current.onSubmit(next);else focusNow(Math.min(next.length,3));}
  function apagar(index:number){const next=pinBackspaceAt(atual.current,index);mudar(next.value);focusNow(next.focus);}
  function enviar(){if(atual.current.length===4)avisos.current.onSubmit(atual.current);}
  function keyDown(index:number,event:React.KeyboardEvent<HTMLInputElement>){const numero=digitoDaTecla(event);if(numero){event.preventDefault();digito(index,numero);return;}if(event.key==="ArrowLeft"){event.preventDefault();focus(index-1);return;}if(event.key==="ArrowRight"){event.preventDefault();focus(index+1);return;}if(event.key==="Backspace"){event.preventDefault();apagar(index);return;}if(event.key==="Enter"){event.preventDefault();enviar();}}
  // teclas com o foco fora dos campos (só o PIN principal da tela, e só habilitado)
  useEffect(()=>{
    if(!autoFocus||disabled)return;
    function aoTecla(event:KeyboardEvent){
      if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey)return;
      const alvo=event.target;
      if(grupo.current&&alvo instanceof Node&&grupo.current.contains(alvo))return; // os campos tratam a própria tecla
      if(campoDeTexto(document.activeElement))return; // caixa de texto, lista ou outro campo de PIN: a tecla é dele
      const janela=document.querySelector('[aria-modal="true"]');
      if(janela&&!(grupo.current&&janela.contains(grupo.current)))return; // janela por cima do PIN
      const numero=digitoDaTecla(event);
      if(numero){event.preventDefault();digito(Math.min(atual.current.length,3),numero);return;}
      if(event.key==="Backspace"){event.preventDefault();if(atual.current.length)apagar(atual.current.length-1);return;}
      if(event.key==="Enter"&&atual.current.length===4){event.preventDefault();enviar();}
    }
    window.addEventListener("keydown",aoTecla);
    return()=>window.removeEventListener("keydown",aoTecla);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- digito/apagar/enviar leem só refs (atual, avisos, fields)
  },[autoFocus,disabled]);
  function setDigit(index:number,raw:string){digito(index,raw);}
  function paste(event:React.ClipboardEvent<HTMLDivElement>){event.preventDefault();const candidate=pastedPin(event.clipboardData.getData("text"));if(!candidate)return;mudar(candidate);avisos.current.onSubmit(candidate);}
  return <div ref={grupo} className={`pin-fields ${variant}`} role="group" aria-label={label} aria-describedby={errorId} onPaste={paste}>{positions.map((position,index)=><input key={position} ref={node=>{fields.current[index]=node}} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={1} value={value[index]||""} disabled={disabled} aria-label={position} aria-invalid={Boolean(error)} onChange={event=>setDigit(index,event.target.value)} onKeyDown={event=>keyDown(index,event)} onFocus={event=>event.currentTarget.select()}/>)}</div>;
}
