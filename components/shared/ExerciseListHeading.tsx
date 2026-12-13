import { exerciseListBadges } from "../../app/exercise-list-badges.mjs";
import { exerciseLaterality } from "../../app/exercise-prescription.mjs";
import type { AdminExercise } from "../../types";
import type { ExerciseFilterOption } from "../../lib/types";

export function ExerciseListHeading({exercise,families,showLaterality=false}:{exercise:AdminExercise;families:ExerciseFilterOption[];showLaterality?:boolean}) {
  const badges=exerciseListBadges(exercise,families);
  return <strong className="exercise-list-heading">
    <span className="exercise-list-name">{exercise.name}</span>
    {badges.showTest&&<em className="test-data-badge">TESTE</em>}
    {badges.families.map(family=><em key={family.id} className="achievement-family-badge" aria-label={"Família de conquista: "+family.label}>{family.label}</em>)}
    {showLaterality&&exerciseLaterality(exercise)==="unilateral"&&<em className="unilateral-badge">Unilateral</em>}
  </strong>;
}
