"use client";
// Planeta Terrinha, administração > Crianças: cadastro (só nome ou apelido: LGPD), a fila da criança escolhida
// (pôr da biblioteca; subir, descer e tirar SÓ os que ainda não foram jogados), a frase do dado, o resumo e o histórico.
// Arquivar (007; relato de 23/12/2026 02:23): uma confirmação; a criança sai das escolhas (Quem joga, avisos, lista) e o
// histórico, a fila e a partida ficam; recusado se ela estiver jogando NESTE aparelho e (Item 5, D4) se o banco tem uma
// partida salva dela (de qualquer aparelho) ou se não deu para conferir. "Arquivadas (N)": resumo, "Voltar
// a ativas" e "Excluir de vez" (mostra o que vai sumir; 2ª confirmação só liga com o nome digitado igual).
// M-20261225-02, item 4.2: o aviso vermelho some assim que o professor mexe no que estava errado (o padrão do PR 30):
// o do cadastro ao mexer no nome; o da fila ao trocar o treino a pôr. Não some com o tempo; o botão confere de novo.
import { useEffect, useRef, useState } from "react";
import { PERSONAGENS } from "../../config/temporada-1.mjs";
import { estadoDaFila, moverItem, pendentes, porNaFila, proximoItem, tirarItem, type ResultadoFila } from "../../fila.mjs";
import { resumoParaTela } from "../../registro-sessao.mjs";
import { validarNomePraticante, type ContagemCrianca, type PraticanteLido, type RepositorioKids } from "../../repositorio-kids.mjs";
import { etiquetaDaFila } from "./AbaInicio";
import { AvisoGravacao, Avatar, contar, dataCurta, useGravacao, type DadosAdmin } from "./comum";
import { ConfirmarDuas } from "./ConfirmarDuas";

function minutos(s: unknown) {
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return n < 60 ? `${Math.round(n)} s` : `${Math.round(n / 60)} min`;
}

export function AbaCriancas({ dados, repo, escolhida, onEscolher, focarNome, recarregar, jaJogando = [] }: { dados: DadosAdmin; repo: RepositorioKids; escolhida: string | null; onEscolher: (id: string) => void; focarNome: boolean; recarregar: () => void; jaJogando?: string[] }) {
  const [nome, setNome] = useState("");
  const cadastro = useGravacao();
  const fila = useGravacao();
  const arquivo = useGravacao();
  const exclusao = useGravacao();
  const [arquivando, setArquivando] = useState<PraticanteLido | null>(null);
  const [excluindo, setExcluindo] = useState<{ crianca: PraticanteLido; contagem: ContagemCrianca } | null>(null);
  const lendoContagem = useRef(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const [treinoNovo, setTreinoNovo] = useState("");
  useEffect(() => { if (focarNome) campoNome.current?.focus(); }, [focarNome]);

  const c = dados.criancas.find((x) => x.id === escolhida) ?? dados.criancas[0] ?? null;
  const filaDe = (id: string) => dados.filas.find((f) => f.crianca_id === id) ?? null;
  const ativos = dados.treinos.filter((t) => !t.arquivado);
  const treinoDe = (id: string) => dados.treinos.find((t) => t.id === id);
  const escolhaTreino = ativos.some((t) => t.id === treinoNovo) ? treinoNovo : ativos[0]?.id ?? "";

  async function cadastrar() {
    let limpo: string;
    try { limpo = validarNomePraticante(nome); } catch (e) { cadastro.avisar((e as Error).message); return; }
    let criada: { id: string } | null = null;
    const ok = await cadastro.rodar(async () => { criada = await repo.criarPraticante({ id: globalThis.crypto.randomUUID(), nome: limpo, personagem: PERSONAGENS[0].id }); }, `Salvo: ${limpo}`);
    if (ok && criada) { setNome(""); onEscolher((criada as { id: string }).id); recarregar(); }
  }

  async function mudarFila(calcular: () => ResultadoFila) {
    if (!c) return;
    const atual = filaDe(c.id);
    const r = calcular();
    if (!r.ok) { fila.avisar(r.motivo); return; }
    await fila.rodar(() => repo.gravarFila({ crianca_id: c.id, itens: r.itens, versao: atual ? atual.versao : null }));
    // gravou, ou a fila mudou em outro aparelho (conflito): lê de novo nos dois casos
    recarregar();
  }

  function pedirArquivar(x: PraticanteLido) {
    if (jaJogando.includes(x.id)) { arquivo.avisar(`${x.nome} está jogando neste aparelho agora. Tire ${x.nome} do jogo (botão Sair) antes de arquivar.`); return; }
    setArquivando(x);
  }
  async function arquivar(x: PraticanteLido) {
    const ok = await arquivo.rodar(() => repo.arquivarCrianca(x.id, x.nome), `Arquivada: ${x.nome}. Ela está em "Arquivadas", com o histórico e a fila guardados.`);
    if (ok) recarregar();
  }
  async function desarquivar(x: PraticanteLido) {
    const ok = await exclusao.rodar(() => repo.desarquivarCrianca(x.id), `${x.nome} voltou para as crianças ativas.`);
    if (ok) { onEscolher(x.id); recarregar(); }
  }
  async function pedirExclusao(x: PraticanteLido) {
    if (lendoContagem.current) return;
    lendoContagem.current = true;
    try { setExcluindo({ crianca: x, contagem: await repo.contagemDe(x.id) }); }
    catch (e) { exclusao.avisar(`Não consegui ler o que seria apagado: ${(e as Error).message}`); }
    finally { lendoContagem.current = false; }
  }
  async function excluirDeVez(x: PraticanteLido) {
    const ok = await exclusao.rodar(() => repo.excluirCrianca(x.id), `Excluída de vez: ${x.nome}.`);
    if (ok) recarregar();
  }

  const sessoesDe = c ? dados.sessoes.filter((s) => s.praticante_id === c.id).sort((a, b) => String(b.fim ?? "").localeCompare(String(a.fim ?? ""))) : [];
  const prox = c ? proximoItem(filaDe(c.id), dados.sessoes) : null;
  const tProx = prox ? treinoDe(prox.treino_id) : null;

  return (
    <div data-kids="aba-criancas">
      <div className="kj-ad-tit"><div><h2>Crianças</h2><p>A fila de treinos de cada criança e o que ela já fez.</p></div></div>
      <div className="kj-ad-lado">
        <div className="kj-ad-col">
        <div className="kj-ad-card">
          <h3>👧 Crianças</h3>
          {dados.criancas.map((x) => {
            const et = etiquetaDaFila(pendentes(filaDe(x.id), dados.sessoes));
            return (
              <button key={x.id} type="button" className="kj-ad-item" aria-current={x.id === c?.id} data-kids="item-crianca" data-crianca={x.nome} onClick={() => onEscolher(x.id)}>
                <Avatar crianca={x} tamanho={34} /><b>{x.nome}</b>
                {dados.com006 && <span className={`kj-ad-tag ${et.classe}`} style={{ marginLeft: "auto" }}>{et.texto}</span>}
              </button>
            );
          })}
          <form className="kj-ad-acoes" onSubmit={(e) => { e.preventDefault(); void cadastrar(); }}>
            <input ref={campoNome} value={nome} maxLength={30} onChange={(e) => { cadastro.limparErro(); setNome(e.target.value); }} placeholder="Nome ou apelido" aria-label="Nome ou apelido da criança" style={{ flex: 1, minWidth: 0 }} data-kids="nome-crianca" />
            <button type="submit" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={cadastro.ocupado} data-kids="adicionar-crianca">Adicionar</button>
          </form>
          <AvisoGravacao g={cadastro.g} onde="crianca" />
          <p className="kj-ad-dica">Só nome ou apelido (LGPD).</p>
        </div>
        {dados.arquivadas.length > 0 && (
          <div className="kj-ad-card" data-kids="arquivadas">
            <h3>🗄️ Arquivadas ({dados.arquivadas.length})</h3>
            {dados.arquivadas.map((x) => {
              const r = resumoParaTela(dados.sessoes.filter((s) => s.praticante_id === x.id));
              return (
                <div key={x.id} className="kj-ad-linha" data-kids="item-arquivada" data-crianca={x.nome} style={{ flexWrap: "wrap" }}>
                  <Avatar crianca={x} tamanho={30} /><b style={{ flex: 1 }}>{x.nome}</b>
                  <span className="kj-ad-sub" data-kids="resumo-arquivada" style={{ width: "100%" }}>{r.jogou ? `${contar(r.treinos, "treino concluído", "treinos concluídos")} · ${r.tempo} de aventura · ${contar(r.monstros, "monstro", "monstros")} · ${contar(r.baus, "baú", "baús")} · ${contar(r.figurinhas, "figurinha", "figurinhas")}` : "Ainda não jogou."}</span>
                  <button type="button" className="kj-ad-btn kj-ad-peq" disabled={exclusao.ocupado || !dados.com007} data-kids="desarquivar" onClick={() => void desarquivar(x)}>Voltar a ativas</button>
                  <button type="button" className="kj-ad-btn kj-ad-peq" disabled={exclusao.ocupado || !dados.com007} data-kids="excluir-crianca" onClick={() => void pedirExclusao(x)}>Excluir de vez</button>
                </div>
              );
            })}
            <AvisoGravacao g={exclusao.g} onde="excluir-crianca" />
          </div>
        )}
        </div>
        {c ? (
          <div className="kj-ad-col">
            <div className="kj-ad-card" data-kids="fila" data-crianca={c.nome}>
              <h3><Avatar crianca={c} tamanho={32} /> Fila de treinos de {c.nome}</h3>
              {!dados.com006 ? <div className="kj-ad-vazio">A fila fica disponível depois da atualização 006 do banco.</div> : (
                <>
                  <div className="kj-ad-filaed">
                    {!(filaDe(c.id)?.itens.length) && <div className="kj-ad-vazio">Fila vazia.</div>}
                    {estadoDaFila(filaDe(c.id), dados.sessoes).map((i, k, todos) => {
                      const t = treinoDe(i.treino_id);
                      const jogado = i.estado === "feito";
                      // só entre os ainda não jogados: o 1º não sobe, o último não desce
                      const primeiro = i.estado === "vez", ultimo = k === todos.length - 1;
                      return (
                        <div key={i.id} className={`kj-ad-f${jogado ? " kj-ad-f-feito" : i.estado === "vez" ? " kj-ad-f-vez" : ""}`} data-kids="item-fila" data-estado={i.estado} data-treino={t?.nome ?? ""}>
                          <span className="kj-ad-n">{k + 1}</span>
                          <div><b>{t?.nome ?? "(treino não encontrado)"}</b><div className="kj-ad-sub">{t ? contar(t.itens.length, "bloco", "blocos") : ""} · {jogado ? "✓ feito" : i.estado === "vez" ? "▶ é o próximo" : "na fila"}</div></div>
                          {!jogado && (
                            <div className="kj-ad-mov">
                              <button type="button" title="Subir" aria-label={`Subir ${t?.nome ?? ""}`} disabled={fila.ocupado || primeiro} data-kids="subir" onClick={() => void mudarFila(() => moverItem(filaDe(c.id), dados.sessoes, i.id, -1))}>↑</button>
                              <button type="button" title="Descer" aria-label={`Descer ${t?.nome ?? ""}`} disabled={fila.ocupado || ultimo} data-kids="descer" onClick={() => void mudarFila(() => moverItem(filaDe(c.id), dados.sessoes, i.id, 1))}>↓</button>
                              <button type="button" title="Tirar" aria-label={`Tirar ${t?.nome ?? ""} da fila`} disabled={fila.ocupado} data-kids="tirar" onClick={() => void mudarFila(() => tirarItem(filaDe(c.id), dados.sessoes, i.id))}>✕</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="kj-ad-acoes">
                    <select value={escolhaTreino} onChange={(e) => { fila.limparErro(); setTreinoNovo(e.target.value); }} aria-label="Treino para pôr na fila" data-kids="treino-para-fila" disabled={!ativos.length}>
                      {ativos.map((t) => <option key={t.id} value={t.id}>{t.nome} ({contar(t.itens.length, "bloco", "blocos")})</option>)}
                    </select>
                    <button type="button" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={!escolhaTreino || fila.ocupado} data-kids="por-na-fila" onClick={() => void mudarFila(() => porNaFila(filaDe(c.id), escolhaTreino, globalThis.crypto.randomUUID()))}>+ Pôr na fila</button>
                  </div>
                  {!ativos.length && <p className="kj-ad-dica">Crie um treino na aba Treinos Kids para pôr na fila.</p>}
                  <AvisoGravacao g={fila.g} onde="fila" />
                  {tProx && (
                    <div className="kj-ad-dado" data-kids="frase-dado">
                      <span aria-hidden="true">🎲</span>
                      <div>Na próxima vez o dado mostra 1 a {tProx.itens.length + 2} e cai no {tProx.itens.length} ({tProx.nome}: {contar(tProx.itens.length, "bloco", "blocos")}). Se {c.nome} abandonar, o {tProx.nome} volta na vez seguinte.</div>
                    </div>
                  )}
                </>
              )}
            </div>
            {(() => {
              // relato de 23/12/2026 02:53: os cinco números saem das MESMAS linhas do histórico abaixo
              const r = resumoParaTela(sessoesDe);
              return (
                <div className="kj-ad-card" data-kids="resumo" data-jogou={r.jogou ? "sim" : "nao"}>
                  <h3>⭐ Resumo de {c.nome}</h3>
                  <div className="kj-ad-resumo kj-ad-cinco">
                    <div className="kj-ad-num"><b data-kids="resumo-treinos">{r.treinos}</b><span>treinos concluídos</span></div>
                    <div className="kj-ad-num"><b data-kids="resumo-tempo">{r.tempo}</b><span>tempo de aventura</span></div>
                    <div className="kj-ad-num"><b data-kids="resumo-monstros">{r.monstros}</b><span>monstros derrotados</span></div>
                    <div className="kj-ad-num"><b data-kids="resumo-baus">{r.baus}</b><span>baús abertos</span></div>
                    <div className="kj-ad-num"><b data-kids="resumo-figurinhas">{r.figurinhas}</b><span>figurinhas achadas</span></div>
                  </div>
                  {!r.jogou && <div className="kj-ad-vazio" data-kids="resumo-vazio">Ainda não jogou.</div>}
                </div>
              );
            })()}
            <div className="kj-ad-card" data-kids="historico">
              <h3>📜 Histórico de {c.nome}</h3>
              {!sessoesDe.length ? <div className="kj-ad-vazio">Ainda não jogou.</div> : (
                <table>
                  <thead><tr><th>Data</th><th>Treino</th><th>Tempo jogado</th><th>Resultado</th></tr></thead>
                  <tbody>
                    {sessoesDe.map((s) => {
                      const m = s.missao as { treino?: { nome?: string } } | undefined;
                      const abandonada = s.resultado === "abandonada";
                      return (
                        <tr key={String(s.id)} data-kids="linha-historico" data-resultado={abandonada ? "abandonada" : "concluida"}>
                          <td>{dataCurta(s.fim ?? s.inicio)}</td>
                          <td>{m?.treino?.nome ?? treinoDe(String(s.treino_id))?.nome ?? "—"}</td>
                          <td>{minutos(s.tempo_ativo_s)}</td>
                          <td>{abandonada ? <span className="kj-ad-tag kj-ad-am">Abandonado, volta na próxima</span> : <span className="kj-ad-tag kj-ad-ok">Concluído</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="kj-ad-acoes" data-kids="acoes-crianca">
              <button type="button" className="kj-ad-btn kj-ad-peq" disabled={arquivo.ocupado || !dados.com007} title={dados.com007 ? undefined : "Precisa da atualização 007 do banco"} data-kids="arquivar-crianca" onClick={() => pedirArquivar(c)}>Arquivar {c.nome}</button>
              {!dados.com007 && <span className="kj-ad-dica" data-kids="arquivar-sem-007">Arquivar liga depois da atualização 007 do banco.</span>}
            </div>
            <AvisoGravacao g={arquivo.g} onde="arquivar" />
          </div>
        ) : <div className="kj-ad-card kj-ad-vazio">{dados.arquivadas.length ? "Nenhuma criança ativa. As arquivadas estão ao lado." : "Cadastre a primeira criança ao lado."}</div>}
      {arquivando && (
        <ConfirmarDuas titulo="Arquivar criança" onCancelar={() => setArquivando(null)}
          onConfirmar={() => { const x = arquivando; setArquivando(null); void arquivar(x); }}
          passos={[{ texto: `Arquivar ${arquivando.nome}? Ela sai das escolhas; histórico e fila ficam guardados`, sim: "Sim, arquivar" }]} />
      )}
      {excluindo && (
        <ConfirmarDuas titulo="Excluir de vez" onCancelar={() => setExcluindo(null)}
          onConfirmar={() => { const x = excluindo.crianca; setExcluindo(null); void excluirDeVez(x); }}
          passos={[
            {
              texto: `Excluir de vez ${excluindo.crianca.nome}? Tudo dela some e não dá para desfazer`, sim: "Sim, continuar",
              detalhe: (
                <ul data-kids="o-que-some" style={{ margin: "12px 0 0 18px" }}>
                  <li>{contar(excluindo.contagem.sessoes, "sessão do histórico", "sessões do histórico")}</li>
                  <li>{contar(excluindo.contagem.itensNaFila, "treino na fila", "treinos na fila")}</li>
                  <li>{excluindo.contagem.partidaSalva ? "a partida salva (Continuar mais tarde)" : "nenhuma partida salva"}</li>
                </ul>
              ),
            },
            { texto: `Tem certeza? Tudo de ${excluindo.crianca.nome} será apagado em todos os aparelhos: histórico, fila e partida salva. Não dá para desfazer`, sim: "Excluir de vez", digitarNome: excluindo.crianca.nome },
          ]} />
      )}
      </div>
    </div>
  );
}
