"use client";
// Planeta Terrinha: "Sair" do jogo. Vale para a SESSÃO INTEIRA (todas as abas que ainda não terminaram):
//   - "Continuar mais tarde": salva a partida de cada criança e volta à administração (com PIN);
//   - "Encerrar partida": pede "Tem certeza? O progresso desta partida será perdido", grava cada uma como abandonada
//     (o treino volta na próxima vez), descarta as partidas salvas e volta à administração.
// Se uma gravação falha, nada sai do jogo deste navegador: a janela mostra o erro e dá para tentar de novo.
import { useRef, useState } from "react";

export function JanelaSair({ nomes, onContinuarDepois, onEncerrar, onCancelar }: { nomes: string[]; onContinuarDepois: () => Promise<void>; onEncerrar: () => Promise<void>; onCancelar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, setEstado] = useState<"parado" | "salvando" | "erro">("parado");
  const [erro, setErro] = useState("");
  const trava = useRef(false);

  async function rodar(fn: () => Promise<void>) {
    if (trava.current) return;
    trava.current = true;
    setEstado("salvando"); setErro("");
    try { await fn(); }
    catch (e) { setEstado("erro"); setErro((e as Error).message || "Não deu para salvar."); trava.current = false; }
  }

  return (
    <div className="kj-ad-modal" role="dialog" aria-modal="true" aria-labelledby="kj-sair-titulo" data-kids="janela-sair">
      <div className="kj-ad-caixa kj-admin" style={{ position: "static", overflow: "visible" }}>
        <h2 id="kj-sair-titulo">Sair do jogo</h2>
        <p className="kj-ad-prox">Vale para todas as crianças desta sessão{nomes.length ? `: ${nomes.join(", ")}` : ""}.</p>
        {!confirmando ? (
          <div className="kj-ad-acoes">
            <button type="button" className="kj-ad-btn kj-ad-jogo" disabled={estado === "salvando"} data-kids="continuar-depois" onClick={() => void rodar(onContinuarDepois)}>Continuar mais tarde</button>
            <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="encerrar" onClick={() => setConfirmando(true)}>Encerrar partida</button>
            <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="cancelar-sair" onClick={onCancelar} style={{ marginLeft: "auto" }}>Voltar ao jogo</button>
          </div>
        ) : (
          <>
            <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Tem certeza? O progresso desta partida será perdido</p>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-pri" disabled={estado === "salvando"} data-kids="confirmar-encerrar" onClick={() => void rodar(onEncerrar)}>Sim, encerrar</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} onClick={() => setConfirmando(false)}>Não</button>
            </div>
          </>
        )}
        {estado === "salvando" && <p className="kj-ad-gravacao kj-ad-gravacao-salvando" role="status">Salvando…</p>}
        {estado === "erro" && <p className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert" data-kids="erro-sair">Não deu: {erro} Nada foi perdido; tente de novo.</p>}
      </div>
    </div>
  );
}
