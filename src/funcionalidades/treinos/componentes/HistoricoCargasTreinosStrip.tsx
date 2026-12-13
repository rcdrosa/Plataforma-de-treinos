"use client";
import { useLayoutEffect, useRef } from "react";
import { registroCargaIdentity, positionLatestCargaInView } from "../../alunos/clareza-experiencia-aluno.mjs";
import type { HistoricoCargasExercicios } from "../../../compartilhado/tipos";

export function HistoricoCargasTreinosStrip({ exercicioId, exercicioNome, history }: { exercicioId: string; exercicioNome: string; history: HistoricoCargasExercicios[string][string] }) {
  const stripRef = useRef<HTMLSpanElement | null>(null);
  const chronologicalHistorico = [...history].reverse();
  const historicoIdentity = chronologicalHistorico.map((entry, index) => registroCargaIdentity(entry) || `legacy:${entry.date}:${entry.load}:${index}`).join("|");
  useLayoutEffect(() => {
    positionLatestCargaInView(stripRef.current);
  }, [historicoIdentity]);
  return <span className="load-history-strip" ref={stripRef} role="region" aria-label={`Execuções anteriores de ${exercicioNome}`} data-exercise-history={exercicioId}>{chronologicalHistorico.map((entry, historicoIndex) => {
    const formattedDate = new Date(`${entry.date}T12:00:00`).toLocaleDateString("pt-BR", { day:"2-digit", month:"2-digit" });
    const status = historicoIndex === chronologicalHistorico.length - 1 ? "execução anterior mais recente" : "execução anterior";
    return <span className="previous-load" tabIndex={0} aria-label={`${formattedDate}, ${entry.load}, ${status}`} key={`${entry.recordedAt || entry.date}-${entry.load}-${historicoIndex}`}><small>{formattedDate}</small><b>{entry.load}</b><em>{status}</em></span>;
  })}</span>;
}
