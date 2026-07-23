"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase/browser";

type PrescribedExercise = { id: string; name: string; sets?: number | null; repetitions?: string | null; suggested_load?: string | null; rpe?: number | null; duration_seconds?: number | null; distance_meters?: number | null; rest_seconds?: number | null; side?: string | null; notes?: string | null };
type Block = { id: string; type: string; subtitle?: string | null; notes?: string | null; position: number; exercises?: PrescribedExercise[] };
type Snapshot = { title: string; objective?: string | null; tier?: string; blocks: Block[] };
type Assignment = { id: string; routine_id: string | null; current_position: number; prescription_snapshot: Snapshot & { items?: Array<{ position: number; template: Snapshot }> } };
type CompletedBlock = { block_snapshot: Block; note: string | null; completed_at: string };
type Execution = { id: string; status: string; started_at: string; completed_at?: string | null; duration_seconds?: number | null; attendance_id?: string | null; workout_snapshot: Snapshot; workout_execution_blocks?: CompletedBlock[] };

const blockLabels: Record<string, string> = { warmup: "Aquecimento", mobility: "Mobilidade", stability: "Estabilidade", strength: "Força", main: "Principal", accessories: "Acessórios", athletic: "Atlético", plyometrics: "Pliometria", metabolic: "Metabólico", circuit: "Circuito", emom: "EMOM", abdominals: "Abdominais", finisher: "Finalizador", recovery: "Recuperação" };

export function Stage5WorkoutPanel() {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [execution, setExecution] = useState<Execution | null>(null);
  const [history, setHistory] = useState<Execution[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const currentSnapshot = useMemo(() => {
    if (execution) return execution.workout_snapshot;
    if (!assignment) return null;
    if (assignment.routine_id && assignment.prescription_snapshot.items) return assignment.prescription_snapshot.items.find(item => item.position === assignment.current_position)?.template ?? null;
    return assignment.prescription_snapshot;
  }, [assignment, execution]);

  async function load() {
    if (!supabase) return;
    const assignmentResult = await supabase.from("workout_assignments").select("id,routine_id,current_position,prescription_snapshot").eq("active", true).is("ended_at", null).maybeSingle();
    if (!assignmentResult.error) setAssignment(assignmentResult.data as Assignment | null);
    const executionResult = await supabase.from("workout_executions").select("id,status,started_at,workout_snapshot").eq("status", "in_progress").maybeSingle();
    if (!executionResult.error) setExecution(executionResult.data as Execution | null);
    const historyResult = await supabase.from("workout_executions").select("id,status,started_at,completed_at,duration_seconds,attendance_id,workout_snapshot,workout_execution_blocks(block_snapshot,note,completed_at)").eq("status", "completed").order("completed_at", { ascending: false }).limit(8);
    if (!historyResult.error) setHistory((historyResult.data ?? []) as Execution[]);
  }
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function invoke(action: string, body: Record<string, unknown> = {}) {
    if (!supabase) return null;
    setBusy(true); setMessage("");
    const result = await supabase.functions.invoke("stage5-operations", { body: { action, ...body } });
    setBusy(false);
    if (result.error) { setMessage("Não foi possível concluir essa etapa."); return null; }
    return result.data;
  }
  async function start() { const result = await invoke("start"); if (result?.executionId) await load(); }
  async function completeBlock(blockId: string) { const result = await invoke("complete_block", { executionId: execution?.id, blockId, note }); if (result) { setDone(current => [...new Set([...current, blockId])]); setNote(""); } }
  async function finish() { if (!execution || !window.confirm("Encerrar este treino agora? O próximo treino da rotina será apresentado no próximo acesso.")) return; const result = await invoke("finish", { executionId: execution.id }); if (result) { setExecution(null); setDone([]); await load(); setMessage("Treino encerrado. Sua presença foi registrada ou vinculada."); } }

  if (!currentSnapshot) return <section className="portal-list"><h2>Meu treino</h2><p>Nenhum treino ativo foi atribuído ainda.</p></section>;
  return <section className="portal-list" aria-label="Meu treino">
    <h2>{currentSnapshot.title}</h2><p>{currentSnapshot.objective || "Treino da sua rotina TERRA."}</p>
    {!execution ? <button onClick={start} disabled={busy}>Começar treino</button> : <>
      {currentSnapshot.blocks.map(block => <article className="portal-card" key={block.id}><strong>{blockLabels[block.type] ?? block.type}{block.subtitle ? ` · ${block.subtitle}` : ""}</strong><span>{block.notes || "Conclua este bloco quando terminar."}</span>{(block.exercises ?? []).map(exercise => <small key={exercise.id}>{exercise.name}{exercise.sets ? ` · ${exercise.sets} séries` : ""}{exercise.repetitions ? ` · ${exercise.repetitions}` : ""}{exercise.suggested_load ? ` · ${exercise.suggested_load}` : ""}{exercise.rpe ? ` · RPE ${exercise.rpe}` : ""}{exercise.duration_seconds ? ` · ${exercise.duration_seconds}s` : ""}{exercise.distance_meters ? ` · ${exercise.distance_meters}m` : ""}{exercise.rest_seconds ? ` · descanso ${exercise.rest_seconds}s` : ""}{exercise.side ? ` · ${exercise.side}` : ""}{exercise.notes ? ` · ${exercise.notes}` : ""}</small>)}<button onClick={() => completeBlock(block.id)} disabled={busy || done.includes(block.id)}>{done.includes(block.id) ? "Bloco concluído" : "Concluir bloco"}</button></article>)}
      <label>Observação do bloco<input value={note} onChange={event => setNote(event.target.value)} maxLength={500} /></label>
      <button onClick={finish} disabled={busy}>Encerrar treino</button>
    </>}
    {message && <p role="status">{message}</p>}
    {history.length > 0 && <><h3>Histórico recente</h3>{history.map(item => <div className="portal-card" key={item.id}><strong>{item.workout_snapshot.title}</strong><span>{new Date(item.completed_at ?? item.started_at).toLocaleDateString("pt-BR")}{item.duration_seconds ? ` · ${Math.round(item.duration_seconds / 60)} min` : ""}{item.attendance_id ? " · presença confirmada" : ""}</span>{(item.workout_execution_blocks ?? []).map(block => <small key={block.block_snapshot.id}>{blockLabels[block.block_snapshot.type] ?? block.block_snapshot.type}{block.note ? ` — ${block.note}` : ""}</small>)}</div>)}</>}
  </section>;
}
