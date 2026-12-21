"use client";
// Jogo Kids: pedra, papel e tesoura contra o monstro. Escolha com 1, 2, 3 ou com as setas e Enter (ou clicando).
// As mãos balançam ("pedra... papel... tesoura!") e mostram as jogadas; o monstro joga a sequência PRÉ-GRAVADA
// sorteada para este encontro (encontros.mjs). Empate repete; o resultado da partida vai para a área de zoom.
// Com as tiras do pacote v3 (`tiras`), no lugar das mãozinhas aparecem o unicórnio (na cor do personagem) e o monstro
// do bioma: os dois sacodem 3 vezes, mostram a jogada e reagem (motor/sprites.mjs, quadrosDoJokenpo).
import { useEffect, useRef, useState } from "react";
import { jogar, JOGADAS, type EstadoMonstro, type Jogada } from "../encontros.mjs";
import { BALANCA_MS, quadrosDoJokenpo, type QuadroTira } from "../motor/sprites.mjs";

export type TirasJokenpo = { monstroJokenpo: CanvasImageSource; monstroReacoes: CanvasImageSource; uniJokenpo: CanvasImageSource; uniReacoes: CanvasImageSource };

/** Um quadro de uma tira de 6 quadros num canvas (redesenha só quando o quadro muda). */
function Tira({ img, quadro, quem }: { img: CanvasImageSource; quadro: number; quem: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; const g = c?.getContext("2d"); if (!c || !g) return;
    const w = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width, h = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
    const sw = w / 6;
    c.width = Math.round(sw); c.height = h;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(img, quadro * sw, 0, sw, h, 0, 0, c.width, c.height);
  }, [img, quadro]);
  return <canvas ref={ref} className="kj-tira" data-kids={`tira-${quem}`} data-quadro={quadro} />;
}

const MAO = { pedra: "✊", papel: "✋", tesoura: "✌️" } as const;
const NOME = { pedra: "Pedra", papel: "Papel", tesoura: "Tesoura" } as const;
type Escolha = keyof typeof MAO;

export function PedraPapelTesoura({ estado, tiras = null, onTerminar }: { estado: EstadoMonstro; tiras?: TirasJokenpo | null; onTerminar: (novo: EstadoMonstro) => void }) {
  const [foco, setFoco] = useState(0);
  const [mostrando, setMostrando] = useState<{ jogada: Jogada; novo: EstadoMonstro; etapa: "balanca" | "revela"; desde: number } | null>(null);
  const trava = useRef(false);
  const [agora, setAgora] = useState(0); // relógio da animação das tiras (só enquanto mostra a jogada)
  // A tela de cima redesenha a cada segundo (relógio) e manda um onTerminar novo: guardado num ref, ele não
  // reinicia o tempo da animação (antes o resultado nunca terminava e o monstro não saía da tela).
  const terminar = useRef(onTerminar);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);

  function escolher(escolha: Escolha) {
    if (trava.current) return;
    const { estado: novo, jogada } = jogar(estado, escolha);
    if (!jogada) return;
    trava.current = true;
    setMostrando({ jogada, novo, etapa: "balanca", desde: performance.now() });
  }

  useEffect(() => {
    if (!mostrando) return;
    const espera = mostrando.etapa === "balanca" ? BALANCA_MS : (tiras ? 2000 : 1600);
    const id = window.setTimeout(() => {
      if (mostrando.etapa === "balanca") { setMostrando({ ...mostrando, etapa: "revela", desde: performance.now() }); return; }
      setMostrando(null); trava.current = false;
      terminar.current(mostrando.novo);
    }, espera);
    return () => window.clearTimeout(id);
  }, [mostrando, tiras]);

  useEffect(() => {
    if (!mostrando || !tiras) return;
    const id = window.setInterval(() => setAgora(performance.now()), 50);
    return () => window.clearInterval(id);
  }, [mostrando, tiras]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (mostrando) return;
      if (e.key === "1" || e.key === "2" || e.key === "3") { e.preventDefault(); escolher(JOGADAS[Number(e.key) - 1] as Escolha); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setFoco((f) => (f + 2) % 3); }
      else if (e.key === "ArrowRight") { e.preventDefault(); setFoco((f) => (f + 1) % 3); }
      else if (e.key === "Enter") { e.preventDefault(); escolher(JOGADAS[foco] as Escolha); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  const r = mostrando?.etapa === "revela" ? mostrando.jogada.resultado : null;
  // quadros das tiras: parados no 0 antes de jogar; durante a jogada, pelo relógio da etapa
  const q = mostrando ? quadrosDoJokenpo(mostrando.etapa, Math.max(0, agora - mostrando.desde), mostrando.jogada) : { monstro: { tira: "jokenpo", quadro: 0 } as QuadroTira, unicornio: { tira: "jokenpo", quadro: 0 } as QuadroTira };
  return (
    <div className="kj-painel kj-painel-monstro kj-ppt" data-kids="ppt" data-partida={estado.partidas + 1}>
      <h2>Pedra, papel e tesoura! <small>(partida {estado.partidas + 1} de 2)</small></h2>
      {tiras ? (
        <div className="kj-maos kj-maos-tiras" data-kids="duelo">
          <div className="kj-mao-lado"><small>Você</small><Tira quem={`unicornio-${q.unicornio.tira}`} img={q.unicornio.tira === "jokenpo" ? tiras.uniJokenpo : tiras.uniReacoes} quadro={q.unicornio.quadro} /></div>
          <div className="kj-mao-lado"><small>Monstro</small><Tira quem={`monstro-${q.monstro.tira}`} img={q.monstro.tira === "jokenpo" ? tiras.monstroJokenpo : tiras.monstroReacoes} quadro={q.monstro.quadro} /></div>
        </div>
      ) : (
      <div className="kj-maos">
        <div className="kj-mao-lado"><small>Você</small><span className={`kj-mao${mostrando?.etapa === "balanca" ? " kj-balanca" : ""}`}>{mostrando ? (mostrando.etapa === "revela" ? MAO[mostrando.jogada.crianca as Escolha] : "✊") : "❔"}</span></div>
        <div className="kj-mao-lado"><small>Monstro</small><span className={`kj-mao${mostrando?.etapa === "balanca" ? " kj-balanca" : ""}`}>{mostrando ? (mostrando.etapa === "revela" ? MAO[mostrando.jogada.monstro as Escolha] : "✊") : "👾"}</span></div>
      </div>
      )}
      {r && <p className="kj-resultado" data-kids="resultado-jogada" data-resultado={r}>{r === "empate" ? "Empate! Jogue de novo." : r === "vitoria" ? "Você ganhou!" : "O monstro ganhou!"}</p>}
      {!mostrando && (
        <div className="kj-escolhas" role="group" aria-label="Sua jogada">
          {JOGADAS.map((j, i) => (
            <button key={j} type="button" className={`kj-escolha-ppt${foco === i ? " kj-escolha-on" : ""}`} data-jogada={j} onClick={() => escolher(j as Escolha)} onFocus={() => setFoco(i)}>
              <span className="kj-mao">{MAO[j as Escolha]}</span><span>{i + 1}. {NOME[j as Escolha]}</span>
            </button>
          ))}
        </div>
      )}
      <p className="kj-ajuda">Teclas 1, 2, 3 ou setas e Enter.</p>
    </div>
  );
}
