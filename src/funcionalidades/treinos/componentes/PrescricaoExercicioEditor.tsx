"use client";
import { useState } from "react";
import { lateralidadeExercicio, formatPrescricaoExercicio, normalizeStructuredPrescricao, prescricaoMode, prescricaoUnit, validatePrescricaoExercicio } from "../prescricao-exercicio.mjs";
import type { ExercicioTreino } from "../../../compartilhado/tipos";

export function PrescricaoExercicioEditor({ exercicio, onChange, showValidation = false }: { exercicio: ExercicioTreino; onChange: (exercicio: ExercicioTreino) => void; showValidation?: boolean }) {
  const [touched, setTouched] = useState(false);
  const mode = prescricaoMode(exercicio);
  const unit = prescricaoUnit(exercicio);
  const validation = validatePrescricaoExercicio(exercicio);
  const update = (changes: Partial<ExercicioTreino>) => onChange(normalizeStructuredPrescricao({ ...exercicio, ...changes }) as ExercicioTreino);
  return <fieldset className="prescription-editor">
    <legend>Tipo de prescrição</legend>
    <label><input type="radio" checked={mode === "exact"} onChange={() => update({ prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined })} /> Número exato</label>
    <label><input type="radio" checked={mode === "range"} onChange={() => update({ prescriptionMode: "range", prescriptionUnit: "rep", exactValue: undefined })} /> Faixa de repetições</label>
    <label>Unidade<select value={unit} onChange={event => update({ prescriptionUnit: event.target.value as ExercicioTreino["prescriptionUnit"], ...(event.target.value !== "rep" ? { prescriptionMode: "exact", rangeMin: undefined, rangeMax: undefined } : {}) })}><option value="rep">Repetições</option><option value="s">Segundos</option><option value="m">Metros</option></select></label>
    {mode === "exact" ? <label>Quantidade<input type="number" min="1" step="1" value={exercicio.exactValue || ""} onBlur={() => setTouched(true)} onChange={event => update({ exactValue: Number(event.target.value) || undefined })} /></label> : <><label>Mínimo<input type="number" min="1" step="1" value={exercicio.rangeMin || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMin: Number(event.target.value) || undefined })} /></label><label>Máximo<input type="number" min="1" step="1" value={exercicio.rangeMax || ""} onBlur={() => setTouched(true)} onChange={event => update({ rangeMax: Number(event.target.value) || undefined })} /></label></>}
    <span className="prescription-preview"><small>Prévia</small><strong>{formatPrescricaoExercicio(exercicio) || "Defina a prescrição"}</strong>{lateralidadeExercicio(exercicio) === "unilateral" && <em>Unilateral</em>}</span>
    {(touched || showValidation) && !validation.valid && <small className="field-error">{validation.message}</small>}
  </fieldset>;
}
