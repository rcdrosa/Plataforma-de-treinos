"use client";
// Jogo Kids: efeito de íris (obturador de câmera) por cima da área de zoom. "abrindo": o círculo cresce do centro até
// mostrar tudo; "fechando": encolhe até a tela ficar preta e então chama aoTerminar. Mesmo tempo da íris do mapa.
import { useEffect, useRef } from "react";
import { IRIS_SEGUNDOS } from "../motor/motor-mapa.mjs";

export function Iris({ fase, aoTerminar }: { fase: "abrindo" | "fechando"; aoTerminar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const fim = useRef(aoTerminar);
  useEffect(() => { fim.current = aoTerminar; });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let raf = 0;
    const t0 = performance.now();
    const quadro = (agora: number) => {
      const p = Math.min(1, (agora - t0) / (IRIS_SEGUNDOS * 1000));
      const aberta = fase === "abrindo" ? p : 1 - p;
      const e = aberta * aberta * (3 - 2 * aberta);
      const r = (Math.hypot(el.clientWidth, el.clientHeight) / 2) * e;
      el.style.background = `radial-gradient(circle at 50% 50%, transparent ${r}px, #000 ${r + 1}px)`;
      if (p < 1) raf = requestAnimationFrame(quadro);
      else fim.current();
    };
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [fase]);
  return <div ref={ref} className={`kj-iris kj-iris-${fase}`} data-kids="iris" data-fase={fase} aria-hidden="true" />;
}
