"use client";
// Jogo Kids: o dado da missão. A criança rola, o dado gira e para na face sorteada (já decidida pela semente da
// aba), e a tela mostra a missão: quantos baús, quantos monstros e a figurinha. OK começa o jogo (e a música).
import { useEffect, useRef, useState } from "react";
import { confirmarDado, type Sessao } from "../sessao.mjs";

const FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export function TelaDado({ sessao, onOk }: { sessao: Sessao; onOk: (s: Sessao) => void }) {
  const [fase, setFase] = useState<"parado" | "rolando" | "pronto">("parado");
  const [face, setFace] = useState(0);
  const trava = useRef(false);
  const m = sessao.missao;

  useEffect(() => {
    if (fase !== "rolando") return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      if (n >= 14) { window.clearInterval(id); setFace(m.dado - 1); setFase("pronto"); return; }
      setFace((f) => (f + 1 + Math.floor(Math.random() * 4)) % 6);
    }, 85);
    return () => window.clearInterval(id);
  }, [fase, m.dado]);

  function ok() {
    if (trava.current) return;
    trava.current = true;
    onOk(confirmarDado(sessao, Date.now()));
  }

  return (
    <div className="kj-cartao kj-centro kj-dado" data-kids="tela-dado">
      <h1>{sessao.praticante.nome}, role o dado da missão!</h1>
      <button type="button" className={`kj-face${fase === "rolando" ? " kj-girando" : ""}`} aria-label="Rolar o dado" disabled={fase !== "parado"} onClick={() => setFase("rolando")} data-kids="rolar">
        {FACES[face]}
      </button>
      {fase === "parado" && <p>Clique no dado (ou aperte Enter) para rolar.</p>}
      {fase === "pronto" && (
        <>
          <p className="kj-missao" data-kids="missao" data-baus={m.baus} data-monstros={m.monstros}>
            Sua missão: <strong>{m.baus}</strong> {m.baus === 1 ? "baú" : "baús"} 🧰, <strong>{m.monstros}</strong> {m.monstros === 1 ? "monstro" : "monstros"} 👾 e <strong>1</strong> figurinha ⭐
          </p>
          <button type="button" className="primary kj-grande" autoFocus onClick={ok} data-kids="ok-dado">OK, vamos!</button>
        </>
      )}
    </div>
  );
}
