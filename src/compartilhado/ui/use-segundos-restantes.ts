"use client";

import { useSyncExternalStore } from "react";
import { segundosRestantesBloqueio } from "../../funcionalidades/alunos/conferencia-pin.mjs";

// C3: contagem regressiva do bloqueio de PIN. Redesenha a cada segundo só enquanto há bloqueio.
function assinarRelogio(avisar: () => void) {
  const id = window.setInterval(avisar, 1000);
  return () => window.clearInterval(id);
}
function nadaAssinar() { return () => {}; }
const segundoAtual = () => Math.floor(Date.now() / 1000);
const segundoDoServidor = () => 0;

export function useSegundosRestantes(bloqueadoAte: number): number {
  const ativo = bloqueadoAte > 0;
  const segundo = useSyncExternalStore(ativo ? assinarRelogio : nadaAssinar, segundoAtual, segundoDoServidor);
  if (!ativo || segundo === 0) return 0;
  return segundosRestantesBloqueio(bloqueadoAte, segundo * 1000);
}
