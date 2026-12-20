"use client";
// Jogo Kids: pedra, papel e tesoura contra o monstro. Escolha com 1, 2, 3 ou com as setas e Enter (ou clicando).
// As mãos balançam ("pedra... papel... tesoura!") e mostram as jogadas; o monstro joga a sequência PRÉ-GRAVADA
// sorteada para este encontro (encontros.mjs). Empate repete; o resultado da partida vai para a área de zoom.
import { useEffect, useRef, useState } from "react";
import { jogar, JOGADAS, type EstadoMonstro, type Jogada } from "../encontros.mjs";

const MAO = { pedra: "✊", papel: "✋", tesoura: "✌️" } as const;
const NOME = { pedra: "Pedra", papel: "Papel", tesoura: "Tesoura" } as const;
type Escolha = keyof typeof MAO;

export function PedraPapelTesoura({ estado, onTerminar }: { estado: EstadoMonstro; onTerminar: (novo: EstadoMonstro) => void }) {
  const [foco, setFoco] = useState(0);
  const [mostrando, setMostrando] = useState<{ jogada: Jogada; novo: EstadoMonstro; etapa: "balanca" | "revela" } | null>(null);
  const trava = useRef(false);
  // A tela de cima redesenha a cada segundo (relógio) e manda um onTerminar novo: guardado num ref, ele não
  // reinicia o tempo da animação (antes o resultado nunca terminava e o monstro não saía da tela).
  const terminar = useRef(onTerminar);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);

  function escolher(escolha: Escolha) {
    if (trava.current) return;
    const { estado: novo, jogada } = jogar(estado, escolha);
    if (!jogada) return;
    trava.current = true;
    setMostrando({ jogada, novo, etapa: "balanca" });
  }

  useEffect(() => {
    if (!mostrando) return;
    const espera = mostrando.etapa === "balanca" ? 900 : 1600;
    const id = window.setTimeout(() => {
      if (mostrando.etapa === "balanca") { setMostrando({ ...mostrando, etapa: "revela" }); return; }
      setMostrando(null); trava.current = false;
      terminar.current(mostrando.novo);
    }, espera);
    return () => window.clearTimeout(id);
  }, [mostrando]);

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
  return (
    <div className="kj-painel kj-painel-monstro kj-ppt" data-kids="ppt" data-partida={estado.partidas + 1}>
      <h2>Pedra, papel e tesoura! <small>(partida {estado.partidas + 1} de 2)</small></h2>
      <div className="kj-maos">
        <div className="kj-mao-lado"><small>Você</small><span className={`kj-mao${mostrando?.etapa === "balanca" ? " kj-balanca" : ""}`}>{mostrando ? (mostrando.etapa === "revela" ? MAO[mostrando.jogada.crianca as Escolha] : "✊") : "❔"}</span></div>
        <div className="kj-mao-lado"><small>Monstro</small><span className={`kj-mao${mostrando?.etapa === "balanca" ? " kj-balanca" : ""}`}>{mostrando ? (mostrando.etapa === "revela" ? MAO[mostrando.jogada.monstro as Escolha] : "✊") : "👾"}</span></div>
      </div>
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
