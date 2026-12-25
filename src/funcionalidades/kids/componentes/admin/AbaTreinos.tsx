"use client";
// Planeta Terrinha, administração > Treinos Kids: a lista e o editor em BLOCOS de séries (relato de 23/12/2026 02:26):
// cada bloco tem o número de séries (1 a 10), um ou mais exercícios da biblioteca que não estão aposentados (com a
// quantidade em repetições ou segundos conforme a medida) e, com 2 ou mais exercícios, o modo: em voltas (A, B, A, B) ou
// um exercício por vez (A, A, B, B). Pôr, tirar e mudar de ordem os blocos e os exercícios de cada bloco; a névoa com
// a prévia na Vila; Salvar (recusa bloco sem exercício). O treino antigo abre já como blocos de 1 exercício e 1 série. "Excluir" = arquivar, recusado quando o treino está numa fila ainda não jogada (diz onde);
// pede duas confirmações (ConfirmarDuas; relato de 23/12/2026 02:27).
// «Circo dos 5 ajustes» (25/12/2026): o aviso vermelho do Salvar some assim que o rascunho muda ou outro treino é
// escolhido (item 2); a caixa de cada bloco começa em «Escolha um exercício…» e volta para ela depois de pôr (item 3);
// os dois modos explicam com os exercícios e as séries do próprio bloco (item 4).
// «Mapas por treino» (M-20261225-02, item 1.3; com o 009): abaixo da névoa, as 4 caixas «Mapas deste treino» (todas
// marcadas no treino novo). Pelo menos 1 fica marcada; não desmarca se os blocos não couberem nos que sobram, e o
// «+ Novo bloco» avisa e não põe bloco acima da capacidade (6 lugares por mapa, menos a figurinha). O Salvar recusa
// com a mesma frase. O cartão diz quantos mapas.
// Mudar um treino vale para as próximas vezes: a sessão já jogada guardou a cópia dela.
import { useCallback, useEffect, useRef, useState } from "react";
import { BIOMAS, MAX_BLOCOS, MAX_EXERCICIOS_POR_BLOCO, MAX_SERIES, NEVOA } from "../../config/temporada-1.mjs";
import { alternarBioma, biomasLidos, limiteDeBlocos, textoDaCapacidade, textoDosMapas } from "../../biomas-treino.mjs";
import { filasComTreinoPendente } from "../../fila.mjs";
import { exemploDosModos, rotuloMedida, textoDoBloco, totalDeExercicios, type BlocoTreino, type ItemTreinoNovo } from "../../itens-treino.mjs";
import { ABERTO_ATE } from "../../nevoa.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import { NOME_BIOMA, type Treino } from "../../sessao.mjs";
import { AvisoGravacao, contar, useGravacao, type DadosAdmin } from "./comum";
import { ConfirmarDuas } from "./ConfirmarDuas";

const treinoVazio = (): Treino => ({ id: globalThis.crypto.randomUUID(), nome: "", itens: [], nevoa: NEVOA.padrao, arquivado: false, biomas: [...BIOMAS] });
/** A ordem das caixas dos mapas no editor e no «Quem vai jogar agora?». */
export const ORDEM_DAS_CAIXAS = ["floresta", "gelo", "deserto", "pantano"] as const;
/** A lista com o item i trocado de lugar com o vizinho (d = -1 sobe, +1 desce). */
function trocado<T>(lista: T[], i: number, d: number): T[] {
  const j = i + d; if (j < 0 || j >= lista.length) return lista;
  const l = lista.slice(); [l[i], l[j]] = [l[j], l[i]];
  return l;
}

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
  const [rascunho, setRascunhoBruto] = useState<Treino>(() => (!novo && ativos[0] ? structuredClone(ativos[0]) : treinoVazio()));
  // a escolha do <select> de cada bloco (pela posição do bloco); sem escolha = «Escolha um exercício…»
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const salvar = useGravacao();
  const { limparErro } = salvar;
  // toda mudança do rascunho (nome, séries, quantidade, modo, pôr, tirar ou mover, névoa, outro treino) tira o aviso
  // vermelho do Salvar; ele volta se, no próximo Salvar, a conferência ainda recusar
  // o aviso dos mapas (desmarcar que não cabe, ou «+ Novo bloco» acima da capacidade) também sai com a mudança
  const [avisoMapas, setAvisoMapas] = useState<{ onde: "mapas" | "bloco"; texto: string } | null>(null);
  const setRascunho = useCallback((mudar: Treino | ((t: Treino) => Treino)) => { limparErro(); setAvisoMapas(null); setRascunhoBruto(mudar); }, [limparErro]);
  const excluir = useGravacao();
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);

  const escolhiveis = dados.exercicios.filter((e) => !e.aposentado);
  const escolhaDe = (b: number) => (escolhiveis.some((e) => e.id === escolhas[b]) ? escolhas[b] : "");
  const jaSalvo = dados.treinos.some((t) => t.id === rascunho.id);
  const usam = jaSalvo ? filasComTreinoPendente(rascunho.id, dados.filas, dados.sessoes, dados.criancas) : [];
  const editavel = dados.com006;
  const blocos = rascunho.itens;

  const mudarBloco = (b: number, mudar: (x: BlocoTreino) => BlocoTreino | null) =>
    setRascunho((t) => ({ ...t, itens: t.itens.flatMap((x, k) => (k === b ? [mudar(x)].filter((y): y is BlocoTreino => y !== null) : [x])) }));
  const mudarExercicio = (b: number, i: number, mudar: (e: ItemTreinoNovo) => ItemTreinoNovo | null) =>
    mudarBloco(b, (x) => ({ ...x, exercicios: x.exercicios.flatMap((e, k) => (k === i ? [mudar(e)].filter((y): y is ItemTreinoNovo => y !== null) : [e])) }));
  const moverBloco = (b: number, d: number) => { setRascunho((t) => ({ ...t, itens: trocado(t.itens, b, d) })); setEscolhas({}); };
  const tirarBloco = (b: number) => { mudarBloco(b, () => null); setEscolhas({}); };
  const mapas = biomasLidos(rascunho.biomas);
  function novoBloco() {
    if (dados.com009 && blocos.length >= limiteDeBlocos(mapas)) { setAvisoMapas({ onde: "bloco", texto: textoDaCapacidade(mapas) }); return; }
    setRascunho((t) => (t.itens.length >= MAX_BLOCOS ? t : { ...t, itens: [...t.itens, { tipo: "bloco", series: 1, modo: "voltas", exercicios: [] }] }));
  }
  function alternarMapa(b: string) {
    const r = alternarBioma(mapas, b, blocos.length);
    if (r.aviso) { setAvisoMapas({ onde: "mapas", texto: r.aviso }); return; }
    setRascunho((t) => ({ ...t, biomas: r.biomas }));
  }
  function porExercicio(b: number) {
    const e = escolhiveis.find((x) => x.id === escolhaDe(b)); if (!e) return;
    mudarBloco(b, (x) => (x.exercicios.length >= MAX_EXERCICIOS_POR_BLOCO ? x : { ...x, exercicios: [...x.exercicios, { exercicio_id: e.id, nome: e.nome, medida: e.medida, quantidade: e.medida === "segundos" ? 30 : 10 }] }));
    setEscolhas((m) => ({ ...m, [b]: "" })); // a caixa volta para «Escolha um exercício…»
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
            <h4>{t.nome}</h4><div className="kj-ad-sub" data-kids="resumo-treino">{contar(t.itens.length, "bloco", "blocos")} · dado 1 a {t.itens.length + 2}{dados.com009 ? ` · ${textoDosMapas(t.biomas)}` : ""}</div>
            <div className="kj-ad-sub" data-kids="total-exercicios">{contar(totalDeExercicios(t.itens), "exercício", "exercícios")} no total</div>
          </button>
        ))}
      </div>
      {!editavel ? <div className="kj-ad-card kj-ad-vazio">Criar e mudar treinos fica disponível depois da atualização 006 do banco. Os treinos acima continuam valendo para jogar.</div> : (
        <div className="kj-ad-card" data-kids="editor-treino">
          <div className="kj-ad-duas">
            <div>
              <h3>✏️ <input className="kj-ad-nomeed" value={rascunho.nome} maxLength={60} placeholder="Nome do treino" aria-label="Nome do treino" onChange={(e) => setRascunho((t) => ({ ...t, nome: e.target.value }))} data-kids="nome-treino" /></h3>
              {!blocos.length && <div className="kj-ad-vazio">Nenhum bloco ainda. Um bloco tem o número de séries e um ou mais exercícios.</div>}
              {blocos.map((bl, b) => (
                <div key={b} className="kj-ad-bloco" data-kids="bloco" data-bloco={b + 1}>
                  <div className="kj-ad-exl">
                    <span className="kj-ad-n">{b + 1}</span>
                    <b>Bloco {b + 1}</b>
                    <label className="kj-ad-sub">Séries <input type="number" min={1} max={MAX_SERIES} value={bl.series} aria-label={`Séries do bloco ${b + 1}`} data-kids="series"
                      onChange={(e) => mudarBloco(b, (x) => ({ ...x, series: Math.max(1, Math.min(MAX_SERIES, Math.round(Number(e.target.value)) || 1)) }))} /></label>
                    <span className="kj-ad-mov">
                      <button type="button" aria-label={`Subir o bloco ${b + 1}`} data-kids="subir-bloco" disabled={b === 0} onClick={() => moverBloco(b, -1)}>↑</button>
                      <button type="button" aria-label={`Descer o bloco ${b + 1}`} data-kids="descer-bloco" disabled={b === blocos.length - 1} onClick={() => moverBloco(b, 1)}>↓</button>
                    </span>
                    <button type="button" className="kj-ad-x" aria-label={`Tirar o bloco ${b + 1}`} data-kids="tirar-bloco" onClick={() => tirarBloco(b)}>✕</button>
                  </div>
                  {bl.exercicios.length >= 2 && (() => {
                    const ex = exemploDosModos(bl);
                    return (
                      <>
                        <div className="kj-ad-radios" role="radiogroup" aria-label={`Como fazer o bloco ${b + 1}`} data-kids="modo">
                          <label><input type="radio" name={`modo-${rascunho.id}-${b}`} checked={bl.modo !== "sequencia"} data-kids="modo-voltas" onChange={() => mudarBloco(b, (x) => ({ ...x, modo: "voltas" }))} /> <span data-kids="exemplo-voltas">{ex.voltas}</span></label>
                          <label><input type="radio" name={`modo-${rascunho.id}-${b}`} checked={bl.modo === "sequencia"} data-kids="modo-sequencia" onChange={() => mudarBloco(b, (x) => ({ ...x, modo: "sequencia" }))} /> <span data-kids="exemplo-sequencia">{ex.sequencia}</span></label>
                        </div>
                        {ex.iguais && <p className="kj-ad-dica" data-kids="modos-iguais">Com 1 série os dois jeitos são iguais.</p>}
                      </>
                    );
                  })()}
                  {!bl.exercicios.length && <div className="kj-ad-vazio">Bloco sem exercício: escolha um abaixo.</div>}
                  {bl.exercicios.map((it, i) => (
                    <div key={`${i}-${it.exercicio_id ?? it.nome}`} className="kj-ad-exl" data-kids="item-treino" data-exercicio={it.nome}>
                      <span className="kj-ad-n">{String.fromCharCode(65 + i)}</span>
                      <b style={{ flex: 1 }}>{it.nome}</b>
                      <input type="number" min={1} max={600} value={it.quantidade} aria-label={`Quantidade de ${it.nome}`} data-kids="quantidade"
                        onChange={(e) => mudarExercicio(b, i, (x) => ({ ...x, quantidade: Math.max(1, Math.min(600, Math.round(Number(e.target.value)) || 1)) }))} />
                      <span className="kj-ad-un">{rotuloMedida(it.medida)}</span>
                      <span className="kj-ad-mov" style={{ marginLeft: 0 }}>
                        <button type="button" aria-label={`Subir ${it.nome} no bloco ${b + 1}`} data-kids="subir-exercicio" disabled={i === 0} onClick={() => mudarBloco(b, (x) => ({ ...x, exercicios: trocado(x.exercicios, i, -1) }))}>↑</button>
                        <button type="button" aria-label={`Descer ${it.nome} no bloco ${b + 1}`} data-kids="descer-exercicio" disabled={i === bl.exercicios.length - 1} onClick={() => mudarBloco(b, (x) => ({ ...x, exercicios: trocado(x.exercicios, i, 1) }))}>↓</button>
                      </span>
                      <button type="button" className="kj-ad-x" aria-label={`Tirar ${it.nome} do bloco ${b + 1}`} data-kids="tirar-exercicio" onClick={() => mudarExercicio(b, i, () => null)}>✕</button>
                    </div>
                  ))}
                  <div className="kj-ad-acoes">
                    <select value={escolhaDe(b)} className={escolhaDe(b) ? undefined : "kj-ad-escolha-vazia"} onChange={(e) => setEscolhas((m) => ({ ...m, [b]: e.target.value }))} aria-label={`Exercício para pôr no bloco ${b + 1}`} data-kids="exercicio-para-bloco" disabled={!escolhiveis.length}>
                      <option value="" disabled>Escolha um exercício…</option>
                      {escolhiveis.map((e) => <option key={e.id} value={e.id}>{e.nome} ({rotuloMedida(e.medida)})</option>)}
                    </select>
                    <button type="button" className="kj-ad-btn kj-ad-peq" disabled={!escolhaDe(b) || bl.exercicios.length >= MAX_EXERCICIOS_POR_BLOCO} data-kids="mais-exercicio" onClick={() => porExercicio(b)}>+ Exercício no bloco {b + 1}</button>
                  </div>
                  {bl.exercicios.length > 0 && <p className="kj-ad-dica" data-kids="texto-bloco">A criança vai ler: {textoDoBloco(bl)}.</p>}
                </div>
              ))}
              <div className="kj-ad-acoes">
                <button type="button" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={blocos.length >= MAX_BLOCOS} data-kids="novo-bloco" onClick={novoBloco}>+ Novo bloco</button>
              </div>
              {avisoMapas?.onde === "bloco" && <p className="kj-ad-aviso kj-ad-aviso-ambar" role="alert" data-kids="aviso-capacidade">{avisoMapas.texto}</p>}
              {!escolhiveis.length && <p className="kj-ad-dica">Cadastre exercícios na aba Exercícios Kids.</p>}
              <p className="kj-ad-dica" data-kids="usado-em">Cada bloco vira uma parada no mapa (baú ou monstro), na ordem montada; o dado cai no número de blocos. {usam.length ? `Está na fila de: ${usam.join(", ")}.` : "Ainda não está na fila de nenhuma criança."}</p>
            </div>
            <div>
              <label className="kj-ad-fred" style={{ display: "block" }}>Tamanho da névoa: {rascunho.nevoa}
                <input type="range" min={NEVOA.min} max={NEVOA.max} value={rascunho.nevoa} style={{ width: "100%" }} onChange={(e) => setRascunho((t) => ({ ...t, nevoa: Number(e.target.value) }))} data-kids="nevoa" />
              </label>
              <PreviaNevoa vila={vila} raio={rascunho.nevoa} />
              {dados.com009 && (
                <fieldset className="kj-ad-mapas" data-kids="mapas-treino" style={{ border: 0, padding: 0, margin: "14px 0 0" }}>
                  <legend className="kj-ad-fred">Mapas deste treino</legend>
                  <div className="kj-ad-radios">
                    {ORDEM_DAS_CAIXAS.map((b) => (
                      <label key={b}><input type="checkbox" checked={mapas.includes(b)} data-kids="mapa" data-mapa={b} onChange={() => alternarMapa(b)} /> {NOME_BIOMA[b]}</label>
                    ))}
                  </div>
                  <p className="kj-ad-dica">Quanto menos mapas, mais curta a partida.</p>
                  {avisoMapas?.onde === "mapas" && <p className="kj-ad-aviso kj-ad-aviso-ambar" role="alert" data-kids="aviso-mapas">{avisoMapas.texto}</p>}
                </fieldset>
              )}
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
