"use client";
// Planeta Terrinha: "Sair" do jogo.
//   - Com UMA criança: vale para ela (como sempre foi).
//   - Com DUAS OU MAIS: "Quem sai?", logo abaixo "Marque quem sai." (some quando há uma marcada), uma caixa de marcar
//     por criança, NENHUMA marcada de início (a regra é pedir, nunca presumir) e o botão "Marcar todas". Os botões
//     ficam desligados até marcar pelo menos uma; só as marcadas saem e as outras continuam jogando, sem PIN (relato
//     de 23/12/2026 02:33; regras em saida.mjs). Cada botão tem a sua linha de apoio (textos de 24/12/2026, achados
//     de dois agentes cegos no relatório do PR 28).
// Os botões (com duas ou mais; com UMA criança os nomes são os de antes, entre parênteses):
//   - "Guardar e continuar depois" ("Continuar mais tarde"): salva a partida de cada marcada;
//   - "Reiniciar partida": pede o PIN do Professor (fora desta janela) e depois "Tem certeza?"; cada marcada volta ao
//     começo (a sessão atual vira abandonada e uma nova começa com o mesmo treino); a janela reabre na confirmação;
//   - "Desistir desta partida" ("Encerrar partida"): pede a confirmação (quem sai e quem continua), grava cada
//     marcada como abandonada (o treino volta na próxima vez) e descarta a partida salva dela.
// Abrir esta janela pausa o relógio de todas as crianças (KidsJogo); "Voltar ao jogo" retoma o da criança da frente.
// Só quando ninguém sobra o jogo volta à administração (com PIN). Se uma gravação falha, a criança continua no jogo:
// a janela mostra o erro e dá para tentar de novo.
import { useRef, useState } from "react";

type Confirmando = null | "encerrar" | "reiniciar";
export type CriancaSaindo = { id: string; nome: string };

const juntar = (nomes: string[]) => (nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`);

export function JanelaSair({ criancas, onContinuarDepois, onEncerrar, onCancelar, onPedirReinicio, onReiniciar, reiniciar = false, porCrianca = false }: {
  /** Quem pode sair (no "Tem certeza?" do reinício: as que vão reiniciar). */
  criancas: CriancaSaindo[];
  onContinuarDepois: (ids: string[]) => Promise<void>; onEncerrar: (ids: string[]) => Promise<void>; onCancelar: () => void;
  /** "Reiniciar partida": fecha esta janela e pede o PIN do Professor (com as marcadas). */
  onPedirReinicio: (ids: string[]) => void;
  /** "Sim, reiniciar" (depois do PIN certo). */
  onReiniciar: () => Promise<void>;
  /** A janela abre já no "Tem certeza?" do reinício (o PIN acabou de ser conferido). */
  reiniciar?: boolean;
  /** No "Tem certeza?" do reinício: o grupo tem mais de uma criança (a frase cita só as escolhidas). */
  porCrianca?: boolean;
}) {
  const [confirmando, setConfirmando] = useState<Confirmando>(reiniciar ? "reiniciar" : null);
  const [estado, setEstado] = useState<"parado" | "salvando" | "erro">("parado");
  const [erro, setErro] = useState("");
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const trava = useRef(false);
  const varias = criancas.length > 1 && !reiniciar;
  // com uma criança, ela é a escolhida; com várias, só as marcadas que ainda estão no jogo (as que já saíram somem)
  const escolhidas = varias ? criancas.filter((c) => marcadas.includes(c.id)) : criancas;
  const ids = escolhidas.map((c) => c.id);
  const nomesEscolhidos = juntar(escolhidas.map((c) => c.nome));
  const semEscolha = varias && escolhidas.length === 0;
  // quem fica jogando (as não marcadas), para a confirmação de desistir dizer
  const ficam = varias ? criancas.filter((c) => !marcadas.includes(c.id)) : [];
  const fraseDesistir = `Desistir da partida de ${nomesEscolhidos}? O progresso será perdido.${ficam.length ? ` ${juntar(ficam.map((c) => c.nome))} ${ficam.length === 1 ? "continua" : "continuam"} jogando.` : ""}`;
  const explicaReiniciar = <p className="kj-ad-prox" data-kids="explica-reiniciar">«Reiniciar partida» volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo.</p>;

  async function rodar(fn: () => Promise<void>) {
    if (trava.current) return;
    trava.current = true;
    setEstado("salvando"); setErro("");
    try { await fn(); }
    catch (e) { setEstado("erro"); setErro((e as Error).message || "Não deu para salvar."); trava.current = false; }
  }
  const alternar = (id: string) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const ocupado = estado === "salvando";

  return (
    <div className="kj-ad-modal" role="dialog" aria-modal="true" aria-labelledby="kj-sair-titulo" data-kids="janela-sair">
      <div className="kj-ad-caixa kj-admin" style={{ position: "static", overflow: "visible" }}>
        <h2 id="kj-sair-titulo">{confirmando === "reiniciar" ? "Reiniciar partida" : "Sair do jogo"}</h2>
        {varias && confirmando === null && (
          <fieldset className="kj-ad-quem-sai" data-kids="quem-sai" style={{ border: 0, padding: 0, margin: "0 0 .5rem" }}>
            <legend className="kj-ad-prox" style={{ fontWeight: 700 }}>Quem sai?</legend>
            {semEscolha && <p className="kj-ad-prox" data-kids="marque-alguem" style={{ margin: "0 0 .35rem" }}>Marque quem sai.</p>}
            {criancas.map((c) => (
              <label key={c.id} data-kids="sai-crianca" data-crianca={c.nome} style={{ display: "inline-flex", alignItems: "center", gap: ".35rem", marginRight: "1rem" }}>
                <input type="checkbox" checked={marcadas.includes(c.id)} disabled={ocupado} onChange={() => alternar(c.id)} />
                {c.nome}
              </label>
            ))}
            <button type="button" className="kj-ad-btn" data-kids="sai-todas" disabled={ocupado} onClick={() => setMarcadas(criancas.map((c) => c.id))}>Marcar todas</button>
          </fieldset>
        )}
        {!varias && !(reiniciar && porCrianca) && <p className="kj-ad-prox">Vale para todas as crianças desta sessão{criancas.length ? `: ${criancas.map((c) => c.nome).join(", ")}` : ""}.</p>}
        {reiniciar && porCrianca && <p className="kj-ad-prox">Reiniciar a partida de {nomesEscolhidos}. As outras crianças continuam jogando.</p>}
        {confirmando === null && !varias && (
          <>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-jogo" disabled={ocupado} data-kids="continuar-depois" onClick={() => void rodar(() => onContinuarDepois(ids))}>Continuar mais tarde</button>
              <button type="button" className="kj-ad-btn" disabled={ocupado} data-kids="reiniciar" onClick={() => onPedirReinicio(ids)}>Reiniciar partida</button>
              <button type="button" className="kj-ad-btn" disabled={ocupado} data-kids="encerrar" onClick={() => setConfirmando("encerrar")}>Encerrar partida</button>
              <button type="button" className="kj-ad-btn" disabled={ocupado} data-kids="cancelar-sair" onClick={onCancelar} style={{ marginLeft: "auto" }}>Voltar ao jogo</button>
            </div>
            {explicaReiniciar}
          </>
        )}
        {confirmando === null && varias && (
          <>
            <div data-kids="opcoes-sair">
              <div className="kj-ad-acoes">
                <button type="button" className="kj-ad-btn kj-ad-jogo" disabled={ocupado || semEscolha} data-kids="continuar-depois" onClick={() => void rodar(() => onContinuarDepois(ids))}>Guardar e continuar depois</button>
              </div>
              <p className="kj-ad-prox" data-kids="apoio-continuar">A partida fica guardada; a criança volta de onde parou.</p>
              <div className="kj-ad-acoes">
                <button type="button" className="kj-ad-btn" disabled={ocupado || semEscolha} data-kids="reiniciar" onClick={() => onPedirReinicio(ids)}>Reiniciar partida</button>
              </div>
              {explicaReiniciar}
              <div className="kj-ad-acoes">
                <button type="button" className="kj-ad-btn" disabled={ocupado || semEscolha} data-kids="encerrar" onClick={() => setConfirmando("encerrar")}>Desistir desta partida</button>
              </div>
              <p className="kj-ad-prox" data-kids="apoio-encerrar">O progresso se perde e o treino volta para a fila.</p>
            </div>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn" disabled={ocupado} data-kids="cancelar-sair" onClick={onCancelar} style={{ marginLeft: "auto" }}>Voltar ao jogo</button>
            </div>
          </>
        )}
        {confirmando === "encerrar" && (
          <>
            <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">{varias ? fraseDesistir : "Tem certeza? O progresso desta partida será perdido"}</p>
            <div className="kj-ad-acoes">
              {/* «Circo dos 5 ajustes», item 5: nenhum dos dois botões puxa o olho (sem kj-ad-pri); com 2 ou mais, «Sim, desistir» */}
              <button type="button" className="kj-ad-btn" disabled={ocupado || semEscolha} data-kids="confirmar-encerrar" onClick={() => void rodar(() => onEncerrar(ids))}>{varias ? "Sim, desistir" : "Sim, encerrar"}</button>
              <button type="button" className="kj-ad-btn" disabled={ocupado} onClick={() => setConfirmando(null)}>Não</button>
            </div>
          </>
        )}
        {confirmando === "reiniciar" && (
          <>
            <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Tem certeza? A partida volta ao começo: mapa, névoa, baús e monstros recomeçam, e o treino de cada criança continua o mesmo.</p>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-pri" disabled={ocupado} data-kids="confirmar-reiniciar" onClick={() => void rodar(onReiniciar)}>{estado === "erro" ? "Tentar de novo" : "Sim, reiniciar"}</button>
              <button type="button" className="kj-ad-btn" disabled={ocupado} data-kids="nao-reiniciar" onClick={onCancelar}>Não</button>
            </div>
          </>
        )}
        {estado === "salvando" && <p className="kj-ad-gravacao kj-ad-gravacao-salvando" role="status">Salvando…</p>}
        {estado === "erro" && <p className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert" data-kids="erro-sair">Não deu: {erro} Nada foi perdido; tente de novo.</p>}
      </div>
    </div>
  );
}
