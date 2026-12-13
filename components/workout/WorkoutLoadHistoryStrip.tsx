"use client";
import { useLayoutEffect, useRef } from "react";
import { loadRecordIdentity, positionLatestLoadInView } from "../../app/practitioner-experience-clarity.mjs";
import type { ExerciseLoadHistory } from "../../types";

export function WorkoutLoadHistoryStrip({ exerciseId, exerciseName, history }: { exerciseId: string; exerciseName: string; history: ExerciseLoadHistory[string][string] }) {
  const stripRef = useRef<HTMLSpanElement | null>(null);
  const chronologicalHistory = [...history].reverse();
  const historyIdentity = chronologicalHistory.map((entry, index) => loadRecordIdentity(entry) || `legacy:${entry.date}:${entry.load}:${index}`).join("|");
  useLayoutEffect(() => {
    positionLatestLoadInView(stripRef.current);
  }, [historyIdentity]);
  return <span className="load-history-strip" ref={stripRef} role="region" aria-label={`Execuções anteriores de ${exerciseName}`} data-exercise-history={exerciseId}>{chronologicalHistory.map((entry, historyIndex) => {
    const formattedDate = new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { day:"2-digit", month:"2-digit" });
    const status = historyIndex === chronologicalHistory.length - 1 ? "execução anterior mais recente" : "execução anterior";
    return <span className="previous-load" tabIndex={0} aria-label={`${formattedDate}, ${entry.load}, ${status}`} key={`${entry.recordedAt || entry.date}-${entry.load}-${historyIndex}`}><small>{formattedDate}</small><b>{entry.load}</b><em>{status}</em></span>;
  })}</span>;
}
