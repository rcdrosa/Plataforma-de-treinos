import { exercicioListBadges } from "../../app/exercise-list-badges.mjs";
import { lateralidadeExercicio } from "../../app/exercise-prescription.mjs";
import type { AdminExercicio } from "../../types";
import type { ExercicioFilterOption } from "../../lib/types";

export function ExercicioListHeading({exercicio,familias,showLateralidade=false}:{exercicio:AdminExercicio;familias:ExercicioFilterOption[];showLateralidade?:boolean}) {
  const badges=exercicioListBadges(exercicio,familias);
  return <strong className="exercise-list-heading">
    <span className="exercise-list-name">{exercicio.name}</span>
    {badges.showTest&&<em className="test-data-badge">TESTE</em>}
    {badges.families.map(familia=><em key={familia.id} className="achievement-family-badge" aria-label={"Família de conquista: "+familia.label}>{familia.label}</em>)}
    {showLateralidade&&lateralidadeExercicio(exercicio)==="unilateral"&&<em className="unilateral-badge">Unilateral</em>}
  </strong>;
}
