"use client";
// Planeta Terrinha, administração > Início: a faixa do 006 (quando falta), os avisos (cada um com "Montar fila"),
// os números e um cartão por criança com a fila (feito riscado, a vez destacada), a última vez e o próximo treino.
import { avisos, estadoDaFila, pendentes, proximoItem } from "../../fila.mjs";
import { Avatar, contar, dataCurta, type DadosAdmin } from "./comum";

export function etiquetaDaFila(n: number) {
  if (n <= 0) return { classe: "kj-ad-vm", texto: "Sem treino" };
  if (n === 1) return { classe: "kj-ad-am", texto: "Último treino" };
  if (n === 2) return { classe: "kj-ad-am", texto: "Faltam 2" };
  return { classe: "kj-ad-ok", texto: `${n} na fila` };
}

export function ultimaVez(dados: DadosAdmin, criancaId: string) {
  let ultima: string | null = null;
  for (const s of dados.sessoes) if (s.praticante_id === criancaId && typeof s.fim === "string" && (!ultima || s.fim > ultima)) ultima = s.fim;
  return dataCurta(ultima);
}

export function AbaInicio({ dados, onAbrirCrianca, onNovaCrianca, onNovoTreino }: { dados: DadosAdmin; onAbrirCrianca: (id: string) => void; onNovaCrianca: () => void; onNovoTreino: () => void }) {
  const lista = dados.com006 ? avisos(dados.criancas, dados.filas, dados.sessoes) : [];
  const ativos = dados.treinos.filter((t) => !t.arquivado);
  const filaDe = (id: string) => dados.filas.find((f) => f.crianca_id === id) ?? null;
  const semTreino = dados.com006 ? dados.criancas.filter((c) => pendentes(filaDe(c.id), dados.sessoes) === 0).length : 0;
  const treinoDe = (id: string) => dados.treinos.find((t) => t.id === id);
  return (
    <div data-kids="aba-inicio">
      <div className="kj-ad-tit">
        <div><h2>Olá, Professor Terrinha 👋</h2><p>Avisos, crianças e o próximo treino de cada uma.</p></div>
        <div className="kj-ad-acoes" style={{ marginTop: 0 }}>
          <button type="button" className="kj-ad-btn" onClick={onNovaCrianca}>+ Criança</button>
          <button type="button" className="kj-ad-btn kj-ad-pri" onClick={onNovoTreino} disabled={!dados.com006}>+ Treino</button>
        </div>
      </div>
      <div className="kj-ad-resumo" data-kids="numeros">
        <div className="kj-ad-num"><b data-kids="num-criancas">{dados.criancas.length}</b><span>crianças</span></div>
        <div className="kj-ad-num"><b data-kids="num-treinos">{ativos.length}</b><span>treinos na biblioteca</span></div>
        <div className="kj-ad-num"><b data-kids="num-exercicios">{dados.exercicios.filter((e) => !e.aposentado).length}</b><span>exercícios Kids</span></div>
        <div className="kj-ad-num"><b data-kids="num-sem-treino" style={{ color: semTreino ? "var(--verm)" : "var(--verde)" }}>{semTreino}</b><span>sem treino</span></div>
      </div>
      <div className="kj-ad-grade">
        <div className="kj-ad-card" data-kids="avisos">
          <h3>🔔 Avisos</h3>
          {!dados.com006 && <div className="kj-ad-vazio">Os avisos da fila voltam quando a atualização 006 for aplicada.</div>}
          {dados.com006 && !lista.length && <div className="kj-ad-vazio">Nenhum aviso. Todas as crianças têm treinos na fila.</div>}
          {lista.map((a) => (
            <div key={a.crianca_id} className={`kj-ad-aviso kj-ad-aviso-${a.nivel}`} data-kids="aviso" data-nivel={a.nivel}>
              <span aria-hidden="true">{a.pendentes === 0 ? "⛔" : a.pendentes === 1 ? "⚠️" : "🔔"}</span>
              <div><span data-kids="texto-aviso">{a.texto}</span><small>{a.pendentes === 0 ? "Monte a fila para a próxima vez." : `Próximo: ${treinoDe(proximoItem(filaDe(a.crianca_id), dados.sessoes)?.treino_id ?? "")?.nome ?? "—"}.`}</small></div>
              <button type="button" className="kj-ad-btn kj-ad-peq" data-kids="montar-fila" onClick={() => onAbrirCrianca(a.crianca_id)}>Montar fila</button>
            </div>
          ))}
          <p className="kj-ad-dica">Os avisos aparecem só aqui, para o professor. As crianças nunca veem.</p>
        </div>
        <div className="kj-ad-kids">
          {!dados.criancas.length && <div className="kj-ad-vazio">Nenhuma criança cadastrada ainda.</div>}
          {dados.criancas.map((c) => {
            const fila = filaDe(c.id);
            const n = pendentes(fila, dados.sessoes);
            const et = etiquetaDaFila(n);
            const prox = proximoItem(fila, dados.sessoes);
            const t = prox ? treinoDe(prox.treino_id) : null;
            return (
              <button key={c.id} type="button" className="kj-ad-kid" data-kids="cartao-crianca" data-crianca={c.nome} onClick={() => onAbrirCrianca(c.id)}>
                <div className="kj-ad-top">
                  <Avatar crianca={c} />
                  <div><div className="kj-ad-nome">{c.nome}</div><div className="kj-ad-sub">Última vez: {ultimaVez(dados, c.id)}</div></div>
                  {dados.com006 && <span className={`kj-ad-tag ${et.classe}`} style={{ marginLeft: "auto" }}>{et.texto}</span>}
                </div>
                {dados.com006 && (
                  <div className="kj-ad-fila">
                    {estadoDaFila(fila, dados.sessoes).map((i) => (
                      <span key={i.id} className={`kj-ad-chip${i.estado === "feito" ? " kj-ad-chip-feito" : i.estado === "vez" ? " kj-ad-chip-vez" : ""}`} data-estado={i.estado}>{treinoDe(i.treino_id)?.nome ?? "?"}</span>
                    ))}
                  </div>
                )}
                <div className="kj-ad-prox" data-kids="proximo-treino">
                  {!dados.com006 ? "Fila disponível depois da atualização 006." : t ? <>Próxima vez joga o <b>{t.nome}</b> · {contar(t.itens.length, "exercício", "exercícios")}</> : <b style={{ color: "var(--verm)" }}>Sem treino na fila</b>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
