"use client";
// Planeta Terrinha: "Quem vai jogar agora?". Marca uma ou mais crianças; quem está sem treino na fila fica apagada e
// não dá para marcar. Cada uma mostra o próximo treino e "partida salva" quando tem. Com partida salva: "Continuar
// partida" (padrão) ou "Começar nova" (pede confirmação: a salva é descartada e conta como abandonada). Se o treino
// da partida salva não é mais o próximo da fila: "O treino desta partida mudou de lugar na fila" e só "Começar nova".
// Sem o 006 (não há fila): escolhe o treino de cada criança numa lista.
// «Mapas por treino» (M-20261225-02, item 1.4; com o 009): cada criança marcada mostra as 4 caixas dos mapas do
// próximo treino dela, com as mesmas regras do editor. A troca vale SÓ para esta partida (vai na cópia do treino da
// sessão) e não muda o treino salvo. Escondido no «Continuar partida» (a partida já tem os mapas dela).
import { useEffect, useRef, useState } from "react";
import { alternarBioma, biomasLidos } from "../../biomas-treino.mjs";
import { proximoItem } from "../../fila.mjs";
import type { PartidaLida, RepositorioKids } from "../../repositorio-kids.mjs";
import { NOME_BIOMA, type Praticante, type Treino } from "../../sessao.mjs";
import { ORDEM_DAS_CAIXAS } from "./AbaTreinos";
import { Avatar, contar, type DadosAdmin } from "./comum";

export type EscolhaJogo = {
  crianca: Praticante;
  treino: Treino;
  filaItemId: string | null;
  /** partida salva para continuar (o jogo volta nela) */
  continuar: PartidaLida | null;
  /** partida salva que será descartada (e registrada como abandonada) antes de começar a nova */
  descartar: PartidaLida | null;
};

type Linha = { crianca: Praticante; treino: Treino | null; filaItemId: string | null; partida: PartidaLida | null; mudou: boolean };

export function JanelaQuemJoga({ dados, repo, jaJogando, onCancelar, onComecar }: { dados: DadosAdmin; repo: RepositorioKids; jaJogando: string[]; onCancelar: () => void; onComecar: (e: EscolhaJogo[]) => void }) {
  const [partidas, setPartidas] = useState<Map<string, PartidaLida | null> | null>(dados.com006 ? null : new Map());
  const [erro, setErro] = useState("");
  // a leitura das partidas salvas falhou: "▶ Começar" fica desligado (começar sem saber apagaria a partida salva)
  const [falhouLer, setFalhouLer] = useState("");
  const [leitura, setLeitura] = useState(0);
  const [marcadas, setMarcadas] = useState<Set<string>>(() => new Set());
  const [novaPara, setNovaPara] = useState<Set<string>>(() => new Set());
  const [treinoSem006, setTreinoSem006] = useState<Record<string, string>>({});
  const [confirmar, setConfirmar] = useState<string[] | null>(null);
  // os mapas desta partida, por criança (sem escolha = os do treino); e o aviso de quem tentou desmarcar o que não cabe
  const [mapasPara, setMapasPara] = useState<Record<string, string[]>>({});
  const [avisoMapas, setAvisoMapas] = useState<Record<string, string>>({});
  const trava = useRef(false);
  const ativos = dados.treinos.filter((t) => !t.arquivado);

  useEffect(() => {
    if (!dados.com006) return;
    let vivo = true;
    Promise.all(dados.criancas.map(async (c) => [c.id, await repo.lerPartida(c.id)] as const))
      .then((pares) => { if (vivo) setPartidas(new Map(pares)); }, (e: Error) => { if (vivo) setFalhouLer(`Não consegui ler as partidas salvas: ${e.message}`); });
    return () => { vivo = false; };
  }, [dados, repo, leitura]);

  const linhas: Linha[] = dados.criancas.map((c) => {
    if (!dados.com006) {
      const t = ativos.find((x) => x.id === treinoSem006[c.id]) ?? ativos[0] ?? null;
      return { crianca: c, treino: t, filaItemId: null, partida: null, mudou: false };
    }
    const prox = proximoItem(dados.filas.find((f) => f.crianca_id === c.id), dados.sessoes);
    const treino = prox ? dados.treinos.find((t) => t.id === prox.treino_id) ?? null : null;
    const partida = partidas?.get(c.id) ?? null;
    return { crianca: c, treino, filaItemId: prox?.id ?? null, partida, mudou: Boolean(partida && partida.filaItemId !== (prox?.id ?? null)) };
  });
  const podeMarcar = (l: Linha) => !jaJogando.includes(l.crianca.id) && (Boolean(l.treino) || (l.partida !== null && !l.mudou));
  const continua = (l: Linha) => Boolean(l.partida && !l.mudou && !novaPara.has(l.crianca.id));

  function alternar(id: string) {
    setMarcadas((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  const mapasDe = (l: Linha) => biomasLidos(mapasPara[l.crianca.id] ?? l.treino?.biomas);
  function alternarMapa(l: Linha, b: string) {
    if (!l.treino) return;
    const r = alternarBioma(mapasDe(l), b, l.treino.itens.length);
    setAvisoMapas((m) => ({ ...m, [l.crianca.id]: r.aviso ?? "" }));
    if (!r.aviso) setMapasPara((m) => ({ ...m, [l.crianca.id]: r.biomas }));
  }
  function escolhas(): EscolhaJogo[] {
    return linhas.filter((l) => marcadas.has(l.crianca.id) && podeMarcar(l)).flatMap((l): EscolhaJogo[] => {
      if (continua(l) && l.partida) return [{ crianca: l.crianca, treino: l.partida.sessao.treino, filaItemId: l.partida.filaItemId, continuar: l.partida, descartar: null }];
      if (!l.treino) return [];
      // a cópia do treino desta partida leva os mapas escolhidos aqui (o treino salvo não muda)
      return [{ crianca: l.crianca, treino: dados.com009 ? { ...l.treino, biomas: mapasDe(l) } : l.treino, filaItemId: l.filaItemId, continuar: null, descartar: l.partida }];
    });
  }
  function comecar() {
    if (trava.current) return;
    const e = escolhas();
    if (!e.length) { setErro("Marque pelo menos uma criança."); return; }
    const descartadas = e.filter((x) => x.descartar).map((x) => x.crianca.nome);
    if (descartadas.length && !confirmar) { setConfirmar(descartadas); return; }
    trava.current = true;
    onComecar(e);
  }

  return (
    <div className="kj-ad-modal" role="dialog" aria-modal="true" aria-labelledby="kj-quem-joga" data-kids="quem-joga">
      <div className="kj-ad-caixa">
        <h2 id="kj-quem-joga">Quem vai jogar agora?</h2>
        <p className="kj-ad-prox">Marque uma ou mais crianças. Cada uma joga o próximo treino da fila dela; no jogo, as abas trocam de uma para outra.</p>
        {partidas === null ? (falhouLer ? (
          <div data-kids="falhou-ler-partidas">
            <p className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert">{falhouLer} Nada foi apagado.</p>
            <button type="button" className="kj-ad-btn" onClick={() => { setFalhouLer(""); setLeitura((n) => n + 1); }} data-kids="ler-partidas-de-novo">Tentar de novo</button>
          </div>
        ) : <p className="kj-ad-vazio">Procurando partidas salvas…</p>) : (
          <div className="kj-ad-esc">
            {linhas.map((l) => {
              const pode = podeMarcar(l);
              const id = l.crianca.id;
              return (
                <div key={id} className={`kj-ad-opcao${pode ? "" : " kj-ad-off"}`} data-kids="escolha-crianca" data-crianca={l.crianca.nome} data-pode={pode ? "sim" : "nao"}>
                  <label>
                    <input type="checkbox" checked={marcadas.has(id) && pode} disabled={!pode} onChange={() => { setErro(""); setConfirmar(null); alternar(id); }} data-kids="marcar" />
                    <Avatar crianca={l.crianca} tamanho={34} />
                    <span style={{ minWidth: 0 }}>
                      <b>{l.crianca.nome}</b>
                      {jaJogando.includes(id) ? <span className="kj-ad-prox" style={{ display: "block" }}>já está jogando</span> : dados.com006 && (
                        <span className="kj-ad-prox" style={{ display: "block" }} data-kids="proximo">{l.treino ? `${l.treino.nome} · ${contar(l.treino.itens.length, "bloco", "blocos")}` : "sem treino na fila"}</span>
                      )}
                    </span>
                  </label>
                  {!dados.com006 && !jaJogando.includes(id) && (
                    <select value={l.treino?.id ?? ""} aria-label={`Treino de ${l.crianca.nome}`} data-kids="treino-sem-fila" onChange={(e) => setTreinoSem006((m) => ({ ...m, [id]: e.target.value }))} disabled={!ativos.length}>
                      {ativos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                    </select>
                  )}
                  {dados.com009 && pode && marcadas.has(id) && !continua(l) && l.treino && (
                    <div className="kj-ad-prox" data-kids="mapas-partida">
                      <div className="kj-ad-radios">
                        {ORDEM_DAS_CAIXAS.map((b) => (
                          <label key={b}><input type="checkbox" checked={mapasDe(l).includes(b)} data-kids="mapa-partida" data-mapa={b} onChange={() => alternarMapa(l, b)} /> {NOME_BIOMA[b]}</label>
                        ))}
                      </div>
                      {avisoMapas[id] && <p className="kj-ad-aviso kj-ad-aviso-ambar" role="alert" data-kids="aviso-mapas-partida">{avisoMapas[id]}</p>}
                    </div>
                  )}
                  {l.partida && !jaJogando.includes(id) && (
                    <div data-kids="partida-salva">
                      <span className="kj-ad-salva">partida salva</span>
                      {l.mudou ? <div className="kj-ad-prox" data-kids="partida-mudou">O treino desta partida mudou de lugar na fila</div> : (
                        <div className="kj-ad-prox kj-ad-radios">
                          <label><input type="radio" name={`partida-${id}`} checked={!novaPara.has(id)} onChange={() => { setConfirmar(null); setNovaPara((s) => { const n = new Set(s); n.delete(id); return n; }); }} data-kids="continuar-partida" /> Continuar partida</label>
                          <label><input type="radio" name={`partida-${id}`} checked={novaPara.has(id)} onChange={() => { setConfirmar(null); setNovaPara((s) => new Set(s).add(id)); }} data-kids="comecar-nova" /> Começar nova</label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {!dados.criancas.length && <p className="kj-ad-vazio">Cadastre as crianças na aba Crianças.</p>}
        {confirmar && <p className="kj-ad-aviso kj-ad-aviso-ambar" role="alert" data-kids="confirmar-nova">Começar nova partida para {confirmar.join(", ")}? A partida salva será descartada e o treino volta na próxima vez. Clique em ▶ Começar de novo para confirmar.</p>}
        {erro && <p className="kj-ad-gravacao kj-ad-gravacao-erro" role="alert">{erro}</p>}
        <div className="kj-ad-acoes" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="kj-ad-btn" onClick={onCancelar} data-kids="cancelar-quem-joga">Cancelar</button>
          <button type="button" className="kj-ad-btn kj-ad-jogo" disabled={partidas === null || !dados.lugares.length} title={dados.lugares.length ? undefined : "Cadastre os lugares dos baús na aba Baús."} onClick={comecar} data-kids="comecar">▶ Começar</button>
        </div>
      </div>
    </div>
  );
}
