import { exercicioListBadges } from "../selos-lista-exercicios.mjs";
import { lateralidadeExercicio } from "../../treinos/prescricao-exercicio.mjs";
import type { AdminExercicio } from "../../../compartilhado/tipos";
import type { ExercicioFilterOption } from "../../../compartilhado/tipos/tipos-estado";

export function ExercicioListHeading({exercicio,familias,showLateralidade=false}:{exercicio:AdminExercicio;familias:ExercicioFilterOption[];showLateralidade?:boolean}) {
  const badges=exercicioListBadges(exercicio,familias);
  return <strong className="exercise-list-heading">
    <span className="exercise-list-name">{exercicio.name}</span>
    {badges.showTest&&<em className="test-data-badge">TESTE</em>}
    {badges.families.map(familia=><em key={familia.id} className="achievement-family-badge" aria-label={"Família de conquista: "+familia.label}>{familia.label}</em>)}
    {showLateralidade&&lateralidadeExercicio(exercicio)==="unilateral"&&<em className="unilateral-badge">Unilateral</em>}
  </strong>;
}
