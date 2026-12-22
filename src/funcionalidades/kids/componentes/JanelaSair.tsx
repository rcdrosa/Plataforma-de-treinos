"use client";
// Planeta Terrinha: "Sair" do jogo. Vale para a SESSÃO INTEIRA (todas as abas que ainda não terminaram):
//   - "Continuar mais tarde": salva a partida de cada criança e volta à administração (com PIN);
//   - "Reiniciar partida": pede o PIN do Professor (fora desta janela) e depois "Tem certeza?"; cada criança volta ao
//     começo (a sessão atual vira abandonada e uma nova começa com o mesmo treino); a janela reabre na confirmação;
//   - "Encerrar partida": pede "Tem certeza? O progresso desta partida será perdido", grava cada uma como abandonada
//     (o treino volta na próxima vez), descarta as partidas salvas e volta à administração.
// Se uma gravação falha, nada sai do jogo deste navegador: a janela mostra o erro e dá para tentar de novo.
import { useRef, useState } from "react";

type Confirmando = null | "encerrar" | "reiniciar";

export function JanelaSair({ nomes, onContinuarDepois, onEncerrar, onCancelar, onPedirReinicio, onReiniciar, reiniciar = false }: {
  nomes: string[]; onContinuarDepois: () => Promise<void>; onEncerrar: () => Promise<void>; onCancelar: () => void;
  /** "Reiniciar partida": fecha esta janela e pede o PIN do Professor. */
  onPedirReinicio: () => void;
  /** "Sim, reiniciar" (depois do PIN certo). */
  onReiniciar: () => Promise<void>;
  /** A janela abre já no "Tem certeza?" do reinício (o PIN acabou de ser conferido). */
  reiniciar?: boolean;
}) {
  const [confirmando, setConfirmando] = useState<Confirmando>(reiniciar ? "reiniciar" : null);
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
        <h2 id="kj-sair-titulo">{confirmando === "reiniciar" ? "Reiniciar partida" : "Sair do jogo"}</h2>
        <p className="kj-ad-prox">Vale para todas as crianças desta sessão{nomes.length ? `: ${nomes.join(", ")}` : ""}.</p>
        {confirmando === null && (
          <>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-jogo" disabled={estado === "salvando"} data-kids="continuar-depois" onClick={() => void rodar(onContinuarDepois)}>Continuar mais tarde</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="reiniciar" onClick={onPedirReinicio}>Reiniciar partida</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="encerrar" onClick={() => setConfirmando("encerrar")}>Encerrar partida</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="cancelar-sair" onClick={onCancelar} style={{ marginLeft: "auto" }}>Voltar ao jogo</button>
            </div>
            <p className="kj-ad-prox" data-kids="explica-reiniciar">«Reiniciar partida» volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo.</p>
          </>
        )}
        {confirmando === "encerrar" && (
          <>
            <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Tem certeza? O progresso desta partida será perdido</p>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-pri" disabled={estado === "salvando"} data-kids="confirmar-encerrar" onClick={() => void rodar(onEncerrar)}>Sim, encerrar</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} onClick={() => setConfirmando(null)}>Não</button>
            </div>
          </>
        )}
        {confirmando === "reiniciar" && (
          <>
            <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Tem certeza? A partida volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo.</p>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-pri" disabled={estado === "salvando"} data-kids="confirmar-reiniciar" onClick={() => void rodar(onReiniciar)}>{estado === "erro" ? "Tentar de novo" : "Sim, reiniciar"}</button>
              <button type="button" className="kj-ad-btn" disabled={estado === "salvando"} data-kids="nao-reiniciar" onClick={onCancelar}>Não</button>
            </div>
          </>
        )}
        {estado === "salvando" && <p className="kj-ad-gravacao kj-ad-gravacao-salvando" role="status">Salvando…</p>}
        {estado === "erro" && <p className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert" data-kids="erro-sair">Não deu: {erro} Nada foi perdido; tente de novo.</p>}
      </div>
    </div>
  );
}
