"use client";
// Planeta Terrinha, administração > Treinos Kids: a lista e o editor (nome; exercícios da biblioteca que não estão
// aposentados, com a quantidade em repetições ou segundos conforme a medida; pôr, tirar e mudar de ordem; a névoa com
// a prévia na Vila; Salvar). "Excluir" = arquivar, recusado quando o treino está numa fila ainda não jogada (diz onde);
// pede duas confirmações (ConfirmarDuas; relato de 23/12/2026 02:27).
// Mudar um treino vale para as próximas vezes: a sessão já jogada guardou a cópia dela.
import { useEffect, useRef, useState } from "react";
import { MAX_EXERCICIOS, NEVOA } from "../../config/temporada-1.mjs";
import { filasComTreinoPendente } from "../../fila.mjs";
import { rotuloMedida, type ItemTreinoNovo } from "../../itens-treino.mjs";
import { ABERTO_ATE } from "../../nevoa.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import type { Treino } from "../../sessao.mjs";
import { AvisoGravacao, contar, useGravacao, type DadosAdmin } from "./comum";
import { ConfirmarDuas } from "./ConfirmarDuas";

const treinoVazio = (): Treino => ({ id: globalThis.crypto.randomUUID(), nome: "", itens: [], nevoa: NEVOA.padrao, arquivado: false });

/** A Vila com a névoa do tamanho escolhido (o buraco em volta do personagem, no ponto de partida). */
function PreviaNevoa({ vila, raio }: { vila: HTMLImageElement | null; raio: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const g = c.getContext("2d"); if (!g) return;
    const W = 560, H = 315; c.width = W; c.height = H;
    // um pedaço da Vila em volta do começo, na escala do jogo (3x), para a névoa ter o tamanho de verdade
    const cx = 836, cy = 610, vw = W / 1.5, vh = H / 1.5;
    if (vila) { const ss = vila.naturalWidth / 1672; g.drawImage(vila, (cx - vw / 2) * ss, (cy - vh / 2) * ss, vw * ss, vh * ss, 0, 0, W, H); }
    else { g.fillStyle = "#5d7a52"; g.fillRect(0, 0, W, H); }
    const nevoa = document.createElement("canvas"); nevoa.width = W; nevoa.height = H;
    const n = nevoa.getContext("2d"); if (!n) return;
    n.fillStyle = "rgb(205,216,242)"; n.fillRect(0, 0, W, H); // opaca, como no jogo
    n.globalCompositeOperation = "destination-out";
    const r = raio * ABERTO_ATE * 8 * 1.5; // até onde abre de vez (células de 8 px do cenário, na escala da prévia)
    const gr = n.createRadialGradient(W / 2, H / 2, r * 0.85, W / 2, H / 2, r * 1.15);
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    n.fillStyle = gr; n.beginPath(); n.arc(W / 2, H / 2, r * 1.15, 0, 7); n.fill();
    g.drawImage(nevoa, 0, 0);
    g.fillStyle = "#ff4d6d"; g.beginPath(); g.arc(W / 2, H / 2, 5, 0, 7); g.fill();
  }, [vila, raio]);
  return <canvas ref={ref} className="kj-ad-previa" data-kids="previa-nevoa" aria-label="Prévia da névoa na Vila" />;
}

export function AbaTreinos({ dados, repo, vila, novo, recarregar }: { dados: DadosAdmin; repo: RepositorioKids; vila: HTMLImageElement | null; novo: number; recarregar: () => void }) {
  const ativos = dados.treinos.filter((t) => !t.arquivado);
  // "+ Treino" da aba Início abre esta aba já com um rascunho vazio (novo > 0; a aba é recriada pela key)
  const [rascunho, setRascunho] = useState<Treino>(() => (!novo && ativos[0] ? structuredClone(ativos[0]) : treinoVazio()));
  const [exercicioNovo, setExercicioNovo] = useState("");
  const salvar = useGravacao();
  const excluir = useGravacao();
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);

  const escolhiveis = dados.exercicios.filter((e) => !e.aposentado);
  const escolha = escolhiveis.some((e) => e.id === exercicioNovo) ? exercicioNovo : escolhiveis[0]?.id ?? "";
  const jaSalvo = dados.treinos.some((t) => t.id === rascunho.id);
  const usam = jaSalvo ? filasComTreinoPendente(rascunho.id, dados.filas, dados.sessoes, dados.criancas) : [];
  const editavel = dados.com006;

  const mudarItem = (i: number, mudar: (it: ItemTreinoNovo) => ItemTreinoNovo | null) =>
    setRascunho((t) => ({ ...t, itens: t.itens.flatMap((it, k) => (k === i ? [mudar(it)].filter((x): x is ItemTreinoNovo => x !== null) : [it])) }));
  const trocar = (i: number, d: number) => setRascunho((t) => {
    const j = i + d; if (j < 0 || j >= t.itens.length) return t;
    const itens = t.itens.slice(); [itens[i], itens[j]] = [itens[j], itens[i]];
    return { ...t, itens };
  });
  function porExercicio() {
    const e = escolhiveis.find((x) => x.id === escolha); if (!e) return;
    setRascunho((t) => (t.itens.length >= MAX_EXERCICIOS ? t : { ...t, itens: [...t.itens, { exercicio_id: e.id, nome: e.nome, medida: e.medida, quantidade: e.medida === "segundos" ? 30 : 10 }] }));
  }
  async function gravar() {
    let salvo: Treino | null = null;
    const ok = await salvar.rodar(async () => { salvo = await repo.salvarTreino(rascunho); }, "Salvo. Vale a partir da próxima vez que jogarem.");
    if (ok && salvo) { setRascunho(structuredClone(salvo)); recarregar(); }
  }
  async function arquivar() {
    const ok = await excluir.rodar(() => repo.arquivarTreino(rascunho.id), "Treino excluído (fica guardado no histórico).");
    if (ok) { const outro = ativos.find((t) => t.id !== rascunho.id); setRascunho(outro ? structuredClone(outro) : treinoVazio()); recarregar(); }
  }

  return (
    <div data-kids="aba-treinos">
      <div className="kj-ad-tit">
        <div><h2>Treinos Kids</h2><p>Monte os treinos com os exercícios Kids. Depois coloque na fila de cada criança.</p></div>
        <button type="button" className="kj-ad-btn kj-ad-pri" disabled={!editavel} data-kids="novo-treino" onClick={() => setRascunho(treinoVazio())}>+ Novo treino</button>
      </div>
      <div className="kj-ad-treinos">
        {!ativos.length && <div className="kj-ad-vazio">Nenhum treino ainda.</div>}
        {ativos.map((t) => (
          <button key={t.id} type="button" className="kj-ad-treino" aria-current={t.id === rascunho.id} data-kids="cartao-treino" data-treino={t.nome} onClick={() => setRascunho(structuredClone(t))}>
            <h4>{t.nome}</h4><div className="kj-ad-sub">{contar(t.itens.length, "exercício", "exercícios")} · dado 1 a {t.itens.length + 2}</div>
          </button>
        ))}
      </div>
      {!editavel ? <div className="kj-ad-card kj-ad-vazio">Criar e mudar treinos fica disponível depois da atualização 006 do banco. Os treinos acima continuam valendo para jogar.</div> : (
        <div className="kj-ad-card" data-kids="editor-treino">
          <div className="kj-ad-duas">
            <div>
              <h3>✏️ <input className="kj-ad-nomeed" value={rascunho.nome} maxLength={60} placeholder="Nome do treino" aria-label="Nome do treino" onChange={(e) => setRascunho((t) => ({ ...t, nome: e.target.value }))} data-kids="nome-treino" /></h3>
              {!rascunho.itens.length && <div className="kj-ad-vazio">Nenhum exercício ainda.</div>}
              {rascunho.itens.map((it, i) => (
                <div key={`${i}-${it.exercicio_id ?? it.nome}`} className="kj-ad-exl" data-kids="item-treino" data-exercicio={it.nome}>
                  <span className="kj-ad-n">{i + 1}</span>
                  <b style={{ flex: 1 }}>{it.nome}</b>
                  <input type="number" min={1} max={600} value={it.quantidade} aria-label={`Quantidade de ${it.nome}`} data-kids="quantidade"
                    onChange={(e) => mudarItem(i, (x) => ({ ...x, quantidade: Math.max(1, Math.min(600, Math.round(Number(e.target.value)) || 1)) }))} />
                  <span className="kj-ad-un">{rotuloMedida(it.medida)}</span>
                  <span className="kj-ad-mov" style={{ marginLeft: 0 }}>
                    <button type="button" aria-label={`Subir ${it.nome}`} disabled={i === 0} onClick={() => trocar(i, -1)}>↑</button>
                    <button type="button" aria-label={`Descer ${it.nome}`} disabled={i === rascunho.itens.length - 1} onClick={() => trocar(i, 1)}>↓</button>
                  </span>
                  <button type="button" className="kj-ad-x" aria-label={`Tirar ${it.nome}`} data-kids="tirar-exercicio" onClick={() => mudarItem(i, () => null)}>✕</button>
                </div>
              ))}
              <div className="kj-ad-acoes">
                <select value={escolha} onChange={(e) => setExercicioNovo(e.target.value)} aria-label="Exercício para pôr no treino" data-kids="exercicio-para-treino" disabled={!escolhiveis.length}>
                  {escolhiveis.map((e) => <option key={e.id} value={e.id}>{e.nome} ({rotuloMedida(e.medida)})</option>)}
                </select>
                <button type="button" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={!escolha || rascunho.itens.length >= MAX_EXERCICIOS} data-kids="mais-exercicio" onClick={porExercicio}>+ Exercício</button>
              </div>
              {!escolhiveis.length && <p className="kj-ad-dica">Cadastre exercícios na aba Exercícios Kids.</p>}
              <p className="kj-ad-dica" data-kids="usado-em">Cada exercício vira uma parada no mapa (baú ou monstro). {usam.length ? `Está na fila de: ${usam.join(", ")}.` : "Ainda não está na fila de nenhuma criança."}</p>
            </div>
            <div>
              <label className="kj-ad-fred" style={{ display: "block" }}>Tamanho da névoa: {rascunho.nevoa}
                <input type="range" min={NEVOA.min} max={NEVOA.max} value={rascunho.nevoa} style={{ width: "100%" }} onChange={(e) => setRascunho((t) => ({ ...t, nevoa: Number(e.target.value) }))} data-kids="nevoa" />
              </label>
              <PreviaNevoa vila={vila} raio={rascunho.nevoa} />
            </div>
          </div>
          <div className="kj-ad-acoes">
            <button type="button" className="kj-ad-btn kj-ad-pri" disabled={salvar.ocupado} data-kids="salvar-treino" onClick={() => void gravar()}>💾 Salvar treino</button>
            {jaSalvo && <button type="button" className="kj-ad-btn" style={{ marginLeft: "auto" }} disabled={excluir.ocupado} data-kids="excluir-treino" onClick={() => setConfirmarExcluir(true)}>Excluir</button>}
          </div>
          <AvisoGravacao g={salvar.g} onde="treino" />
          <AvisoGravacao g={excluir.g} onde="excluir-treino" />
          {confirmarExcluir && (
            <ConfirmarDuas titulo="Excluir treino" onCancelar={() => setConfirmarExcluir(false)}
              onConfirmar={() => { setConfirmarExcluir(false); void arquivar(); }}
              passos={[
                { texto: `Excluir o treino ${rascunho.nome}?`, sim: "Sim, continuar" },
                { texto: "Tem certeza? O treino sai da lista e das escolhas; o histórico das crianças fica guardado", sim: "Sim, excluir" },
              ]} />
          )}
        </div>
      )}
    </div>
  );
}
