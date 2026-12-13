import { achievementFamilySelectionSummary } from "../../app/exercise-list-badges.mjs";
import type { ExerciseFilterOption } from "../../lib/types";

export function AchievementFamilyChoice({selectedIds,options,onChange}:{selectedIds:string[];options:ExerciseFilterOption[];onChange:(ids:string[])=>void}) {
  return <details className="achievement-family-choice">
    <summary>{achievementFamilySelectionSummary(selectedIds)}</summary>
    <div className="achievement-family-options">
      {options.filter(option=>!option.archived||selectedIds.includes(option.id)).map(option=><label key={option.id}><input type="checkbox" checked={selectedIds.includes(option.id)} onChange={()=>onChange(selectedIds.includes(option.id)?selectedIds.filter(id=>id!==option.id):[...selectedIds,option.id])} /><span>{option.label}{option.archived?" · ARQUIVADA":""}</span></label>)}
    </div>
  </details>;
}
