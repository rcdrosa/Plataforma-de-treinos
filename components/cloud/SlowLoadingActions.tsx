"use client";
// Saídas de uma tela de carga que demora demais (portão de restauração e portão da nuvem).
// Só aparece depois de SLOW_STAGE_MS; antes disso a tela de carga fica exatamente como era.
// Usa apenas classes que já existem (primary, secondary).
import { useEffect, useState } from "react";
import { SLOW_STAGE_MS } from "../../app/cloud-load-guard.mjs";

export function SlowLoadingActions({ onRetry, onLocal, localNota }: { onRetry: () => void; onLocal?: () => void; localNota?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_STAGE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <>
      <p>Está demorando mais que o normal.</p>
      {localNota && <p>{localNota}</p>}
      <button className="primary" type="button" onClick={onRetry}>Tentar de novo</button>
      {onLocal && <button className="secondary" type="button" onClick={onLocal}>Abrir com os dados deste computador</button>}
    </>
  );
}
