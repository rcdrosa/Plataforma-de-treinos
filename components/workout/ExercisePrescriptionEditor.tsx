"use client";
import { useState } from "react";
import { exerciseLaterality, formatExercisePrescription, normalizeStructuredPrescription, prescriptionMode, prescriptionUnit, validateExercisePrescription } from "../../app/exercise-prescription.mjs";
import type { WorkoutExercise } from "../../types";

export function ExercisePrescriptionEditor({ exercise, onChange, showValidation = false }: { exercise: WorkoutExercise; onChange: (exercise: WorkoutExercise) => void; showValidation?: boolean }) {
  const [touched, setTouched] = useState(false);
  const mode = prescriptionMode(exercise);
  const unit = prescriptionUnit(exercise);
  const validation = validateExercisePrescription(exercise);
  const update = (changes: Partial<WorkoutExercise>) => onChange(normalizeStructuredPrescription({ ...exercise, ...changes }) as WorkoutExercise);
  return <fieldset className="prescription-editor">
    <legend>Tipo de prescrição</legend>
    <label><input type="radio" checked={mode === "exact"} onChange={() => update({ prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined })} /> Número exato</label>
    <label><input type="radio" checked={mode === "range"} onChange={() => update({ prescriptionMode: "range", prescriptionUnit: "rep", exactValue: undefined })} /> Faixa de repetições</label>
    <label>Unidade<select value={unit} onChange={event => update({ prescriptionUnit: event.target.value as WorkoutExercise["prescriptionUnit"], ...(event.target.value !== "rep" ? { prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined } : {}) })}><option value="rep">Repetições</option><option value="s">Segundos</option><option value="m">Metros</option></select></label>
    {mode === "exact" ? <label>Quantidade<input type="number" min="1" step="1" value={exercise.exactValue || ""} onBlur={() => setTouched(true)} onChange={event => update({ exactValue: Number(event.target.value) || undefined })} /></label> : <><label>Mínimo<input type="number" min="1" step="1" value={exercise.rangeMin || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMin: Number(event.target.value) || undefined })} /></label><label>Máximo<input type="number" min="1" step="1" value={exercise.rangeMax || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMax: Number(event.target.value) || undefined })} /></label></>}
    <span className="prescription-preview"><small>PRÉVIA</small><strong>{formatExercisePrescription(exercise) || "Defina a prescrição"}</strong>{exerciseLaterality(exercise) === "unilateral" && <em>UNILATERAL</em>}</span>
    {(touched || showValidation) && !validation.valid && <small className="field-error">{validation.message}</small>}
  </fieldset>;
}
