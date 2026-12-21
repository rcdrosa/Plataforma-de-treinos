"use client";
// Jogo Kids, tela do Ricardo (só ele: PIN do administrador da Terra). Monta treinos com nome, que ficam guardados
// para usar de novo: cada item = tipo (Força, Agilidade, Coordenação) -> exercício -> repetições. Tamanho da névoa
// com a foto da Vila mostrando a névoa na hora. "Modo teste" (desligado por padrão): velocidade do personagem e
// "revelar o mapa inteiro". Depois: "Para quem?" (a criança escolhe ou se cadastra na tela seguinte).
import { useEffect, useRef, useState } from "react";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { PinFields } from "../../../compartilhado/ui/PinFields";
import { tentarPin } from "../../alunos/conferencia-pin.mjs";
import { guildMasterProfile } from "../../alunos/perfis-selecao.mjs";
import { MAX_EXERCICIOS, NEVOA, TIPOS_EXERCICIO, VELOCIDADE } from "../config/temporada-1.mjs";
import type { Biblioteca } from "../arquivos-kids.mjs";
import { ABERTO_ATE } from "../nevoa.mjs";
import type { RepositorioKids } from "../repositorio-kids.mjs";
import type { Opcoes, Treino } from "../sessao.mjs";

// Formato antigo do item (esta tela sai na Fase 2 do Planeta Terrinha; o repositório converte para o novo ao salvar).
type ItemTreino = { tipo: string; exercicio: string; repeticoes: number };
type TreinoAntigo = Omit<Treino, "itens"> & { itens: ItemTreino[] };

const TIPOS = Object.keys(TIPOS_EXERCICIO) as Array<keyof typeof TIPOS_EXERCICIO>;
const itemNovo = (): ItemTreino => ({ tipo: TIPOS[0], exercicio: TIPOS_EXERCICIO[TIPOS[0]][0], repeticoes: 10 });
const treinoNovo = (): TreinoAntigo => ({ id: globalThis.crypto.randomUUID(), nome: "", itens: [itemNovo()], nevoa: NEVOA.padrao });

/** A Vila com a névoa do tamanho escolhido (o buraco em volta do personagem, no ponto de partida). */
function PreviaNevoa({ biblioteca, raio }: { biblioteca: Biblioteca; raio: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [vila, setVila] = useState<HTMLImageElement | null>(null);
  useEffect(() => { let vivo = true; void biblioteca.imagem("thumb_vila.jpg").then(async (t) => { const im = (await biblioteca.imagem("vila_ia.webp")) || t; if (vivo) setVila(im); }); return () => { vivo = false; }; }, [biblioteca]);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const g = c.getContext("2d"); if (!g) return;
    const W = 560, H = 315; c.width = W; c.height = H;
    // mostra um pedaço da Vila em volta do começo, na escala do jogo (3x), para a névoa ter o tamanho de verdade
    const cx = 836, cy = 610, vw = W / 1.5, vh = H / 1.5;
    if (vila) { const ss = vila.naturalWidth / 1672; g.drawImage(vila, (cx - vw / 2) * ss, (cy - vh / 2) * ss, vw * ss, vh * ss, 0, 0, W, H); }
    else { g.fillStyle = "#3a4a3a"; g.fillRect(0, 0, W, H); }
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
  return <canvas ref={ref} className="kj-previa" data-kids="previa-nevoa" aria-label="Prévia da névoa na Vila" />;
}

export function TelaRicardo({ repo, biblioteca, onConfirmar, onCancelar }: { repo: RepositorioKids; biblioteca: Biblioteca; onConfirmar: (t: Treino, o: Opcoes, revelar: boolean) => void; onCancelar?: () => void }) {
  const [pin, setPin] = useState("");
  const [erroPin, setErroPin] = useState("");
  const [liberado, setLiberado] = useState(false);
  const [treinos, setTreinos] = useState<TreinoAntigo[] | null>(null);
  const [erroLista, setErroLista] = useState("");
  const [rascunho, setRascunho] = useState<TreinoAntigo>(treinoNovo);
  const [modoTeste, setModoTeste] = useState(false);
  const [velocidade, setVelocidade] = useState(VELOCIDADE.padrao);
  const [revelar, setRevelar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const trava = useRef(false);

  function conferir(candidato: string) {
    const r = tentarPin({ storage: appStorage, perfil: guildMasterProfile, candidato, agora: Date.now() });
    if (r.resultado === "ok") { setLiberado(true); setErroPin(""); return; }
    setPin("");
    setErroPin(r.resultado === "bloqueado" ? `Muitas tentativas. Tente de novo em ${r.segundosRestantes} s.` : "PIN errado.");
  }

  useEffect(() => {
    if (!liberado) return;
    let vivo = true;
    repo.listarTreinos().then((lidos) => { const l = lidos.map((t) => ({ ...t, itens: t.itens.map((i) => ({ tipo: TIPOS[0], exercicio: i.nome, repeticoes: i.quantidade })) })); if (vivo) { setTreinos(l); if (l.length) setRascunho(l[0]); } }, (e: Error) => { if (vivo) { setTreinos([]); setErroLista(e.message); } });
    return () => { vivo = false; };
  }, [liberado, repo]);

  if (!liberado) {
    return (
      <div className="kj-cartao kj-centro" data-kids="pin-ricardo">
        <h1>Tela do Ricardo</h1>
        <p>Digite o PIN do administrador para montar o treino.</p>
        <PinFields value={pin} onChange={(v) => { setErroPin(""); setPin(v); }} onSubmit={conferir} error={erroPin} label="PIN do administrador" errorId="kj-erro-pin" autoFocus />
        {erroPin && <p id="kj-erro-pin" className="kj-erro" role="alert">{erroPin}</p>}
        {onCancelar && <button type="button" className="secondary" onClick={onCancelar}>Cancelar</button>}
      </div>
    );
  }

  const mudarItem = (i: number, mudanca: Partial<ItemTreino>) => setRascunho((t) => ({ ...t, itens: t.itens.map((it, k) => {
    if (k !== i) return it;
    const novo = { ...it, ...mudanca };
    if (mudanca.tipo) novo.exercicio = TIPOS_EXERCICIO[mudanca.tipo as keyof typeof TIPOS_EXERCICIO][0];
    return novo;
  }) }));

  async function usarTreino() {
    if (trava.current) return;
    trava.current = true; setSalvando(true); setErro("");
    try {
      const salvo = await repo.salvarTreino(rascunho as unknown as Treino);
      onConfirmar(salvo, { velocidade: modoTeste ? velocidade : VELOCIDADE.padrao, modoTeste }, modoTeste && revelar);
    } catch (e) {
      setErro((e as Error).message);
      trava.current = false; setSalvando(false);
    }
  }

  return (
    <div className="kj-cartao kj-ricardo" data-kids="tela-ricardo">
      <header className="kj-linha kj-entre"><h1>Treino do dia</h1>{onCancelar && <button type="button" className="secondary" onClick={onCancelar}>Cancelar</button>}</header>
      <div className="kj-colunas">
        <section>
          <label className="kj-campo">Treino guardado
            <select value={treinos?.some((t) => t.id === rascunho.id) ? rascunho.id : ""} onChange={(e) => { const t = treinos?.find((x) => x.id === e.target.value); setRascunho(t || treinoNovo()); }} data-kids="treinos-guardados">
              <option value="">(treino novo)</option>
              {(treinos || []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          {erroLista && <p className="kj-erro" role="alert">{erroLista}</p>}
          <button type="button" className="secondary" onClick={() => setRascunho(treinoNovo())}>Novo treino</button>
          <label className="kj-campo">Nome do treino
            <input value={rascunho.nome} maxLength={60} onChange={(e) => setRascunho((t) => ({ ...t, nome: e.target.value }))} placeholder="Ex.: Treino de sábado" data-kids="nome-treino" />
          </label>
          <ol className="kj-itens">
            {rascunho.itens.map((it, i) => (
              <li key={i} className="kj-item" data-kids="item-treino">
                <select aria-label={`Tipo do exercício ${i + 1}`} value={it.tipo} onChange={(e) => mudarItem(i, { tipo: e.target.value })}>
                  {TIPOS.map((t) => <option key={t}>{t}</option>)}
                </select>
                <select aria-label={`Exercício ${i + 1}`} value={it.exercicio} onChange={(e) => mudarItem(i, { exercicio: e.target.value })}>
                  {TIPOS_EXERCICIO[it.tipo as keyof typeof TIPOS_EXERCICIO].map((x) => <option key={x}>{x}</option>)}
                </select>
                <input aria-label={`Repetições do exercício ${i + 1}`} type="number" min={1} max={200} value={it.repeticoes} onChange={(e) => mudarItem(i, { repeticoes: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} />
                <button type="button" className="secondary" aria-label={`Tirar o exercício ${i + 1}`} disabled={rascunho.itens.length <= 1} onClick={() => setRascunho((t) => ({ ...t, itens: t.itens.filter((_, k) => k !== i) }))}>✕</button>
              </li>
            ))}
          </ol>
          <button type="button" className="secondary" data-kids="mais-exercicio" disabled={rascunho.itens.length >= MAX_EXERCICIOS} onClick={() => setRascunho((t) => ({ ...t, itens: [...t.itens, itemNovo()] }))}>+ Exercício</button>
        </section>
        <section>
          <label className="kj-campo">Tamanho da névoa: {rascunho.nevoa}
            <input type="range" min={NEVOA.min} max={NEVOA.max} value={rascunho.nevoa} onChange={(e) => setRascunho((t) => ({ ...t, nevoa: Number(e.target.value) }))} data-kids="nevoa" />
          </label>
          <PreviaNevoa biblioteca={biblioteca} raio={rascunho.nevoa} />
          <label className="kj-check"><input type="checkbox" checked={modoTeste} onChange={(e) => setModoTeste(e.target.checked)} data-kids="modo-teste" /> Modo teste</label>
          {modoTeste && (
            <div className="kj-teste">
              <label className="kj-campo">Velocidade do personagem: {velocidade}
                <input type="range" min={VELOCIDADE.padrao} max={VELOCIDADE.maxTeste} step={10} value={velocidade} onChange={(e) => setVelocidade(Number(e.target.value))} data-kids="velocidade" />
              </label>
              <label className="kj-check"><input type="checkbox" checked={revelar} onChange={(e) => setRevelar(e.target.checked)} data-kids="revelar" /> Revelar o mapa inteiro</label>
            </div>
          )}
        </section>
      </div>
      {erro && <p className="kj-erro" role="alert">{erro}</p>}
      <footer className="kj-linha kj-fim">
        <button type="button" className="primary" disabled={salvando} onClick={usarTreino} data-kids="usar-treino">{salvando ? "Guardando…" : "Usar este treino: para quem? →"}</button>
      </footer>
    </div>
  );
}
