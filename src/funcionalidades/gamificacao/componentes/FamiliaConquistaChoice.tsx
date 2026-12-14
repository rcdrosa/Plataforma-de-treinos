import { familiaConquistaSelectionSummary } from "../../exercicios/selos-lista-exercicios.mjs";
import type { ExercicioFilterOption } from "../../../compartilhado/tipos/tipos-estado";

export function FamiliaConquistaChoice({selectedIds,options,onChange}:{selectedIds:string[];options:ExercicioFilterOption[];onChange:(ids:string[])=>void}) {
  return <details className="achievement-family-choice">
    <summary>{familiaConquistaSelectionSummary(selectedIds)}</summary>
    <div className="achievement-family-options">
      {options.filter(option=>!option.archived||selectedIds.includes(option.id)).map(option=><label key={option.id}><input type="checkbox" checked={selectedIds.includes(option.id)} onChange={()=>onChange(selectedIds.includes(option.id)?selectedIds.filter(id=>id!==option.id):[...selectedIds,option.id])} /><span>{option.label}{option.archived?" · ARQUIVADA":""}</span></label>)}
    </div>
  </details>;
}
