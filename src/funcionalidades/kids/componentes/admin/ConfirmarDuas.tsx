"use client";
// Planeta Terrinha, administração: a janela de confirmação em passos (relatos de 23/12/2026 02:27, 02:29 e 02:23).
// Cada passo tem o seu texto e o seu "Sim"; "Não" ou Esc cancelam em qualquer passo. Nenhuma tecla confirma: o foco
// começa no "Não" (Enter nele cancela). No último passo pode-se exigir que a pessoa DIGITE um nome: o "Sim" só liga
// quando o que foi digitado é igual ao nome (sem contar espaços nas pontas e maiúsculas). Trava síncrona (useRef): um
// duplo clique no último "Sim" chama a ação uma vez só.
import { useEffect, useRef, useState, type ReactNode } from "react";

export type PassoConfirmacao = { texto: ReactNode; sim: string; detalhe?: ReactNode; digitarNome?: string };

const igual = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR") === b.replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");

export function ConfirmarDuas({ titulo, passos, onConfirmar, onCancelar }: { titulo: string; passos: PassoConfirmacao[]; onConfirmar: () => void; onCancelar: () => void }) {
  const [i, setI] = useState(0);
  const [digitado, setDigitado] = useState("");
  const trava = useRef(false);
  const naoRef = useRef<HTMLButtonElement>(null);
  const passo = passos[i];
  const ultimo = i === passos.length - 1;
  const liberado = !passo.digitarNome || igual(digitado, passo.digitarNome);

  useEffect(() => { if (!passo.digitarNome) naoRef.current?.focus(); }, [i, passo.digitarNome]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onCancelar(); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCancelar]);

  function sim() {
    if (!liberado) return;
    if (!ultimo) { setI((n) => n + 1); setDigitado(""); return; }
    if (trava.current) return;
    trava.current = true;
    onConfirmar();
  }

  return (
    <div className="kj-ad-modal" role="dialog" aria-modal="true" aria-labelledby="kj-confirmar-tit" data-kids="confirmar-duas" data-passo={i + 1}>
      <div className="kj-ad-caixa" style={{ width: "min(520px,92vw)" }}>
        <h2 id="kj-confirmar-tit">{titulo}</h2>
        {passos.length > 1 && <p className="kj-ad-sub" data-kids="confirmar-passo">Passo {i + 1} de {passos.length}</p>}
        <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert" data-kids="confirmar-texto" style={{ marginTop: 12 }}>{passo.texto}</p>
        {passo.detalhe}
        {passo.digitarNome && (
          <label style={{ display: "block", marginTop: 12 }}>
            Para confirmar, escreva o nome <b>{passo.digitarNome}</b>:
            <input type="text" value={digitado} autoFocus autoComplete="off" onChange={(e) => setDigitado(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} aria-label={`Escreva ${passo.digitarNome} para confirmar`}
              style={{ display: "block", width: "100%", marginTop: 6 }} data-kids="digitar-nome" />
          </label>
        )}
        <div className="kj-ad-acoes" style={{ justifyContent: "flex-end" }}>
          <button type="button" ref={naoRef} className="kj-ad-btn" onClick={onCancelar} data-kids="confirmar-nao">Não</button>
          <button type="button" className="kj-ad-btn kj-ad-pri" disabled={!liberado} onClick={sim} data-kids={ultimo ? "confirmar-sim-final" : "confirmar-sim"}>{passo.sim}</button>
        </div>
      </div>
    </div>
  );
}
