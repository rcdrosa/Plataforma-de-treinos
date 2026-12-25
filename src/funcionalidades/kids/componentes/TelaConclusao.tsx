"use client";
// Planeta Terrinha: a comemoração (depois de falar com o Professor Terrinha). A Vila escurece ~60%, o unicórnio e o
// Terrinha crescem à esquerda em ~0,6 s, batem o high five (brilho e confete desenhados por código) e terminam numa
// pose que muda de um jogo para outro (joinha ou braços cruzados). À direita, o placar: "Missão cumprida!",
// "Parabéns, <nome>!", monstros x de y, baús, figurinha, "Treino 100% concluído · <tempo ativo>" e Continuar (a
// próxima criança, ou o PIN se era a última).
// A cor do unicórnio nas tiras gira SÓ nos pixels da máscara (motor/cor-mascara.mjs); o Terrinha não muda.
// Sem as tiras (terrinha_comemoracao_*), só a Vila escura e o placar.
// A sessão é gravada no histórico da criança uma vez só: trava síncrona aqui (useRef) e trava por id no repositório;
// o banco ignora id repetido. Depois de gravada, a partida salva da criança é descartada.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Biblioteca } from "../arquivos-kids.mjs";
import { PERSONAGENS } from "../config/temporada-1.mjs";
import { colorirComMascara } from "../motor/cor-mascara.mjs";
import { desenharQuadro } from "../motor/desenhos.mjs";
import type { RepositorioKids } from "../repositorio-kids.mjs";
import { resumoConclusao, textoDuracao, type Sessao } from "../sessao.mjs";

type Artes = { vila: HTMLImageElement | null; highfive: CanvasImageSource | null; poses: CanvasImageSource | null };

/** A tira com o unicórnio na cor do personagem (só onde a máscara é branca). */
async function colorida(biblioteca: Biblioteca, nome: string, matiz: number): Promise<CanvasImageSource | null> {
  const img = await biblioteca.imagem(`${nome}.png`);
  if (!img || !matiz) return img;
  const mascara = await biblioteca.imagem(`${nome}_mascara.png`);
  if (!mascara) return img;
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const m = document.createElement("canvas"); m.width = w; m.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }), gm = m.getContext("2d", { willReadFrequently: true });
  if (!g || !gm) return img;
  g.drawImage(img, 0, 0); gm.drawImage(mascara, 0, 0, w, h);
  const dados = g.getImageData(0, 0, w, h);
  dados.data.set(colorirComMascara(dados.data, gm.getImageData(0, 0, w, h).data, matiz));
  g.putImageData(dados, 0, 0);
  return c;
}

const CRESCER = 0.6, QUADRO = 0.22, INICIO_HF = 0.7; // segundos
const FIM_HF = INICIO_HF + 6 * QUADRO + 0.5;

function Comemoracao({ artes, pose }: { artes: Artes; pose: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; const g = canvas?.getContext("2d"); if (!canvas || !g) return;
    const confete = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: -Math.random() * 0.6, v: 0.12 + Math.random() * 0.25, r: Math.random() * 6, c: ["#ffd34d", "#ff7eb6", "#7ee0ff", "#a6ff7e", "#c8a2ff"][i % 5] }));
    let raf = 0, marca = "";
    const t0 = performance.now();
    function quadro(agora: number) {
      raf = requestAnimationFrame(quadro);
      const t = (agora - t0) / 1000;
      const W = canvas!.clientWidth || 960, H = canvas!.clientHeight || 540;
      if (canvas!.width !== W || canvas!.height !== H) { canvas!.width = W; canvas!.height = H; }
      g!.clearRect(0, 0, W, H);
      if (artes.vila) { const s = Math.max(W / artes.vila.naturalWidth, H / artes.vila.naturalHeight); g!.drawImage(artes.vila, (W - artes.vila.naturalWidth * s) / 2, (H - artes.vila.naturalHeight * s) / 2, artes.vila.naturalWidth * s, artes.vila.naturalHeight * s); }
      g!.fillStyle = `rgba(0,0,0,${0.6 * Math.min(1, t / CRESCER)})`; g!.fillRect(0, 0, W, H); // a Vila escurece ~60%
      const k = Math.min(1, t / CRESCER), cresce = 0.35 + 0.65 * (1 - Math.pow(1 - k, 3));
      const x = W * 0.3, pe = H * 0.9, alt = H * 0.72 * cresce;
      let m = "";
      if (artes.highfive && t < FIM_HF) {
        const q = t < INICIO_HF ? 0 : Math.min(5, Math.floor((t - INICIO_HF) / QUADRO));
        if (q >= 3) { // brilho do high five
          const gr = g!.createRadialGradient(x, pe - alt * 0.75, 0, x, pe - alt * 0.75, alt * 0.45);
          gr.addColorStop(0, "rgba(255,240,170,.85)"); gr.addColorStop(1, "rgba(255,240,170,0)"); g!.fillStyle = gr; g!.fillRect(0, 0, W, H);
        }
        desenharQuadro(g!, artes.highfive, 6, q, x, pe, alt);
        m = `highfive:${q}`;
      } else if (artes.poses) {
        desenharQuadro(g!, artes.poses, 2, pose, x, pe, alt * 1.15);
        m = `pose:${pose}`;
      }
      if (artes.highfive && t > INICIO_HF + 3 * QUADRO) for (const p of confete) { // confete por código
        p.y += p.v / 60; if (p.y > 1.05) p.y = -0.05; p.r += 0.1;
        g!.save(); g!.translate(p.x * W, p.y * H); g!.rotate(p.r); g!.fillStyle = p.c; g!.fillRect(-5, -3, 10, 6); g!.restore();
      }
      if (m !== marca) { marca = m; canvas!.dataset.quadro = m; }
    }
    raf = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(raf);
  }, [artes, pose]);
  return <canvas ref={ref} className="kj-festa-canvas" data-kids="comemoracao" />;
}

export function TelaConclusao({ sessao, repo, biblioteca, aoAtualizar, onFechar, ultima }: { sessao: Sessao; repo: RepositorioKids; biblioteca: Biblioteca | null; aoAtualizar: (mudar: (s: Sessao) => Sessao) => void; onFechar: () => void; ultima: boolean }) {
  const r = resumoConclusao(sessao);
  const [estado, setEstado] = useState<"salvando" | "salvo" | "erro">(sessao.salva ? "salvo" : "salvando");
  const [erro, setErro] = useState("");
  const [avisoBaus, setAvisoBaus] = useState("");
  const [artes, setArtes] = useState<Artes | null>(null);
  const trava = useRef(false);
  const personagem = sessao.praticante.personagem;
  // a pose final muda de um jogo para outro (pela semente do sorteio de cada jogo)
  const pose = Math.abs(sessao.missao.semente | 0) % 2;

  useEffect(() => {
    if (!biblioteca) return;
    let vivo = true;
    const matiz = PERSONAGENS.find((p) => p.id === personagem)?.provisorio.matiz ?? 0;
    void Promise.all([biblioteca.imagem("vila_ia.webp"), colorida(biblioteca, "terrinha_comemoracao_highfive", matiz), colorida(biblioteca, "terrinha_comemoracao_poses", matiz)])
      .then(([vila, highfive, poses]) => { if (vivo) setArtes({ vila, highfive, poses }); }, () => {});
    return () => { vivo = false; };
  }, [biblioteca, personagem]);

  const salvar = useCallback(() => {
    if (trava.current || sessao.salva) return;
    trava.current = true;
    setEstado("salvando"); setErro("");
    repo.salvarSessao(sessao).then(
      (r) => {
        // a posição dos baús não gravou: a conclusão está no histórico, só avisa (M-20261225-02, item 3.6)
        setAvisoBaus(r.avisoBaus ?? "");
        setEstado("salvo"); aoAtualizar((s) => (s.id === sessao.id ? { ...s, salva: true } : s));
        // concluída: a partida salva desta criança não serve mais (se falhar, "Quem vai jogar agora?" percebe que a
        // sessão já foi registrada e a descarta lá)
        void repo.estado006().then((com006) => (com006 ? repo.descartarPartida(sessao.praticante.id) : undefined)).catch(() => {});
      },
      (e: Error) => { setEstado("erro"); setErro(e.message); trava.current = false; },
    );
  }, [repo, sessao, aoAtualizar]);

  // grava sozinha ao abrir a tela (a trava impede a segunda vez)
  useEffect(() => { const id = window.setTimeout(salvar, 0); return () => window.clearTimeout(id); }, [salvar]);

  return (
    <div className="kj-festa" data-kids="conclusao">
      {artes && <Comemoracao artes={artes} pose={pose} />}
      <div className="kj-cartao kj-placar-final">
        <h1>Missão cumprida! 🎉</h1>
        <p className="kj-parabens">Parabéns, <strong>{sessao.praticante.nome}</strong>!</p>
        <ul className="kj-resumo">
          <li><strong data-kids="monstros-derrotados">{r.monstrosDerrotados} de {r.monstrosTotal}</strong> monstros derrotados 👾</li>
          <li><strong data-kids="baus-abertos">{r.bausAbertos} de {r.bausTotal}</strong> baús abertos 🧰</li>
          <li><strong>{r.figurinha ? "1" : "0"}</strong> figurinha ⭐</li>
        </ul>
        <p className="kj-treino-feito">Treino <strong data-kids="porcentagem">{r.porcentagemTreino}%</strong> concluído · <strong data-kids="tempo-total-sessao">{textoDuracao(sessao.tempoAtivoMs || 0)}</strong></p>
        <p className={`kj-salvo kj-salvo-${estado}`} role="status" data-kids="estado-salvo" data-estado={estado}>
          {estado === "salvando" && "Guardando no histórico…"}
          {estado === "salvo" && "Guardado no histórico ✓"}
          {estado === "erro" && `Não guardou: ${erro}`}
        </p>
        {avisoBaus && <p className="kj-erro" role="alert" data-kids="aviso-baus">{avisoBaus}</p>}
        <div className="kj-linha">
          {estado === "erro" && <button type="button" className="primary" data-kids="tentar-salvar" onClick={salvar}>Tentar de novo</button>}
          {estado === "salvo" && <button type="button" className="primary kj-grande" autoFocus data-kids="fechar-aba" onClick={onFechar}>Continuar</button>}
          {estado === "salvo" && <small className="kj-dica-continuar">{ultima ? "volta para o Professor (com o PIN)" : "vai para a próxima criança"}</small>}
        </div>
      </div>
    </div>
  );
}
