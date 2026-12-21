"use client";
// Planeta Terrinha: cada criança que vai jogar escolhe o bichinho (vem marcado o da última vez). Depois, o dado.
import { useRef, useState } from "react";
import { PERSONAGENS } from "../config/temporada-1.mjs";
import { MiniPersonagem } from "./MiniPersonagem";

export function TelaPersonagem({ nome, inicial, atlasDe, numero, total, onPronto }: { nome: string; inicial: string; atlasDe: (id: string) => CanvasImageSource | null; numero: number; total: number; onPronto: (personagem: string) => void }) {
  const [escolhido, setEscolhido] = useState(() => (PERSONAGENS.some((p) => p.id === inicial) ? inicial : PERSONAGENS[0].id));
  const trava = useRef(false);
  return (
    <div className="kj-cartao kj-centro" data-kids="tela-personagem" data-crianca={nome}>
      {total > 1 && <small>{numero} de {total}</small>}
      <h1>{nome}, escolha seu bichinho!</h1>
      <div className="kj-grade" role="radiogroup" aria-label="Bichinho">
        {PERSONAGENS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={escolhido === p.id} className={`kj-escolha${escolhido === p.id ? " kj-escolha-on" : ""}`} data-personagem={p.id} onClick={() => setEscolhido(p.id)}>
            <MiniPersonagem atlas={atlasDe(p.id)} tamanho={96} />
            <span>{p.nome}</span>
          </button>
        ))}
      </div>
      <button type="button" className="primary kj-grande" data-kids="personagem-pronto" onClick={() => { if (trava.current) return; trava.current = true; onPronto(escolhido); }}>Pronto! →</button>
    </div>
  );
}
