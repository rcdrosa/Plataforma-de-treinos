"use client";
// Planeta Terrinha: o dado da missão (D20 do protótipo aprovado). A criança rola, o dado gira, quica e para com a
// face N virada para a tela (N já decidido pela semente da aba; as faces vão de 1 a N+2, ver facesDoDado). Depois
// a tela mostra a divisão: quantos baús, quantos monstros e a figurinha. OK começa o jogo (e a música).
// O three.js só é baixado aqui (import dinâmico de ../motor/dado-3d): fica fora do pacote principal do site.
// Sem WebGL (ou se o módulo não baixar), um dado 2D mostra o mesmo N.
import { useEffect, useMemo, useRef, useState } from "react";
import { facesDoDado, faceDoResultado } from "../missao.mjs";
import { confirmarDado, type Sessao } from "../sessao.mjs";
import type { Dado3D } from "../motor/dado-3d";

type Modo = "carregando" | "3d" | "2d";

export function TelaDado({ sessao, onOk }: { sessao: Sessao; onOk: (s: Sessao) => void }) {
  const [modo, setModo] = useState<Modo>("carregando");
  const [fase, setFase] = useState<"parado" | "rolando" | "pronto">("parado");
  const [numero2d, setNumero2d] = useState<number | null>(null);
  const trava = useRef(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const dado = useRef<Dado3D | null>(null);
  const botao = useRef<HTMLButtonElement | null>(null);
  const m = sessao.missao;
  // a mesma lista em todo desenho: o efeito do dado 2D depende dela e não pode recomeçar a cada número
  const faces = useMemo(() => facesDoDado(m.dado), [m.dado]);
  const alvo = faceDoResultado(faces, m.dado);

  // monta o dado 3D uma vez; qualquer falha (sem WebGL, módulo que não baixou) vira o dado 2D
  useEffect(() => {
    let vivo = true;
    const tela = canvas.current;
    import("../motor/dado-3d")
      .then(({ criarDado3D }) => {
        if (!vivo || !tela) return;
        dado.current = criarDado3D(tela, { rotulos: faces, alvo, aoParar: () => { if (vivo) setFase("pronto"); } });
        setModo("3d");
      })
      .catch(() => { if (vivo) setModo("2d"); });
    return () => { vivo = false; dado.current?.destruir(); dado.current = null; };
  }, [faces, alvo]);

  // o botão nasce desligado (esperando o dado montar): quando liga, recebe o foco para o Enter funcionar
  useEffect(() => { if (modo !== "carregando") botao.current?.focus(); }, [modo]);

  // dado 2D: troca de número algumas vezes e para no N
  useEffect(() => {
    if (modo !== "2d" || fase !== "rolando") return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      if (n >= 14) { window.clearInterval(id); setNumero2d(m.dado); setFase("pronto"); return; }
      setNumero2d(faces[Math.floor(Math.random() * faces.length)]);
    }, 85);
    return () => window.clearInterval(id);
  }, [modo, fase, m.dado, faces]);

  function rolar() {
    if (fase !== "parado" || modo === "carregando") return;
    setFase("rolando");
    if (modo === "3d") dado.current?.rolar();
  }

  function ok() {
    if (trava.current) return;
    trava.current = true;
    onOk(confirmarDado(sessao, Date.now()));
  }

  return (
    <div className="kj-cartao kj-centro kj-dado" data-kids="tela-dado" data-modo={modo}>
      <h1>{sessao.praticante.nome}, role o dado da missão!</h1>
      <canvas ref={canvas} className="kj-dado3d" hidden={modo === "2d"} data-kids="dado-3d" aria-label="Dado da missão (arraste para girar)" />
      {modo === "2d" && (
        <div className={`kj-d20${fase === "rolando" ? " kj-girando" : ""}`} data-kids="dado-2d" data-face={fase === "pronto" ? m.dado : undefined} aria-hidden="true">
          <span>{numero2d ?? "?"}</span>
        </div>
      )}
      {fase !== "pronto" && (
        <button ref={botao} type="button" className="primary kj-grande" disabled={fase !== "parado" || modo === "carregando"} onClick={rolar} data-kids="rolar">
          {fase === "rolando" ? "Rolando…" : "🎲 Rolar o dado"}
        </button>
      )}
      {fase === "parado" && <p>{modo === "3d" ? "Arraste o dado para girar, depois clique em Rolar (ou aperte Enter)." : "Clique em Rolar (ou aperte Enter)."}</p>}
      {fase === "pronto" && (
        <>
          <p className="kj-missao" data-kids="missao" data-baus={m.baus} data-monstros={m.monstros} data-face={m.dado}>
            Saiu <strong>{m.dado}</strong>! Sua missão: <strong>{m.baus}</strong> {m.baus === 1 ? "baú" : "baús"} 🧰, <strong>{m.monstros}</strong> {m.monstros === 1 ? "monstro" : "monstros"} 👾 e <strong>1</strong> figurinha ⭐
          </p>
          <button type="button" className="primary kj-grande" autoFocus onClick={ok} data-kids="ok-dado">OK, vamos!</button>
        </>
      )}
      <span hidden data-kids="faces-do-dado">{faces.join(",")}</span>
      <span hidden data-kids="face-alvo">{alvo}</span>
    </div>
  );
}
