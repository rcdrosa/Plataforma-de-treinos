"use client";
// Jogo Kids: o bichinho parado, de frente (1º quadro do atlas), para as abas e para a escolha do personagem.
import { useEffect, useRef } from "react";

export function MiniPersonagem({ atlas, tamanho = 32 }: { atlas: CanvasImageSource | null; tamanho?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(tamanho * dpr); c.height = Math.round(tamanho * dpr);
    const g = c.getContext("2d"); if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    if (atlas) { g.imageSmoothingEnabled = true; g.drawImage(atlas, 0, 0, 160, 160, 0, 0, c.width, c.height); }
  }, [atlas, tamanho]);
  return <canvas ref={ref} className="kj-mini" style={{ width: tamanho, height: tamanho }} aria-hidden="true" />;
}
