"use client";
// Jogo Kids: o mapa de uma criança (o motor no canvas), o placar no canto, o botão da música e, ao chegar numa
// parada, a área de zoom por cima (o mapa pausa). Falar com o Professor Terrinha encerra a sessão.
import { useCallback, useEffect, useRef, useState } from "react";
import { CENAS } from "../config/temporada-1.mjs";
import type { Biblioteca } from "../arquivos-kids.mjs";
import { criarMotorMapa, revelarMapaInteiro, type MotorMapa } from "../motor/motor-mapa.mjs";
import type { EstadoMusica, Musica } from "../motor/musica.mjs";
import type { LugarBauLido } from "../repositorio-kids.mjs";
import { biomasAbertos, bichinhosDaCena, calcularPlacar, concluirSessao, entrarParada, NOME_BIOMA, parada as paradaDe, paradasPendentes, professorVisivel, reservarExercicio, type Sessao } from "../sessao.mjs";
import { AreaZoom } from "./AreaZoom";

const ROTULO = { bau: "Baú", monstro: "Monstro", figurinha: "Figurinha" } as const;
const musicaDa = (cena: string) => CENAS.find((c) => c.id === cena)?.musica ?? null;
// o botão da música diz o estado verdadeiro (relato de 23/12/2026 02:35); data-som é para os testes
const TEXTO_SOM: Record<EstadoMusica, { texto: string; dica: string }> = {
  tocando: { texto: "🔊 Música ligada", dica: "Música ligada (toque para desligar)" },
  desligada: { texto: "🔇 Música desligada", dica: "Música desligada (toque para ligar)" },
  "sem-musica": { texto: "🔈 Sem música neste lugar", dica: "Este lugar não tem música (toque para desligar)" },
  bloqueada: { texto: "🔇 O navegador bloqueou o som: toque aqui", dica: "Toque para a música tocar" },
};

export function JogoMapa({ sessao, biblioteca, atlas, musica, lugares, aoAtualizar }: { sessao: Sessao; biblioteca: Biblioteca; atlas: CanvasImageSource | null; musica: Musica | null; lugares: readonly LugarBauLido[]; aoAtualizar: (mudar: (s: Sessao) => Sessao) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const motorRef = useRef<MotorMapa | null>(null);
  const sessaoRef = useRef(sessao);
  const atlasRef = useRef(atlas);
  const musicaRef = useRef(musica);
  useEffect(() => { musicaRef.current = musica; }, [musica]);
  const profRef = useRef<HTMLImageElement | null>(null);
  const [cena, setCena] = useState(sessao.mapa.cena);
  const [erro, setErro] = useState("");
  const [somLigado, setSomLigado] = useState(Boolean(musica?.ligada));
  const [som, setSom] = useState<EstadoMusica>(() => musica?.estado ?? "bloqueada");
  // o botão mostra o estado de verdade (liga sozinho no primeiro clique depois de reabrir a página)
  useEffect(() => (musica ? musica.ouvir((ligada, estado) => { setSomLigado(ligada); setSom(estado); }) : undefined), [musica]);
  useEffect(() => { sessaoRef.current = sessao; }, [sessao]);
  useEffect(() => { atlasRef.current = atlas; }, [atlas]);
  useEffect(() => { void biblioteca.imagem("professor_terra.png").then((im) => { profRef.current = im; }); }, [biblioteca]);
  // as tiras do Professor Terrinha (pacote v3); sem elas, o professor desenhado de antes
  const tirasProfRef = useRef<Record<string, HTMLImageElement | null> | null>(null);
  useEffect(() => {
    const nomes = ["terrinha_base", "terrinha_flexao", "terrinha_polichinelo", "terrinha_barra", "terrinha_agua"];
    void Promise.all(nomes.map((n) => biblioteca.imagem(`${n}.png`))).then((imgs) => { tirasProfRef.current = Object.fromEntries(nomes.map((n, i) => [n, imgs[i]])); });
  }, [biblioteca]);

  // a tira "derrotado" de cada monstro: o bichinho que ele vira fica no mapa (sem a tira, não aparece)
  const tirasBichinhoRef = useRef<Record<string, HTMLImageElement | null> | null>(null);
  // C4: só os testes do servidor de desenvolvimento trocam (capturas lado a lado); no site vale PROFESSOR_DESENHO
  const ajusteProfRef = useRef<{ cicloSempre: boolean; escala: number; descerPx: number } | null>(null);
  useEffect(() => {
    const biomas = ["gelo", "floresta", "deserto", "pantano"];
    void Promise.all(biomas.map((bi) => biblioteca.imagem(`monstro_${bi}_derrotado.png`))).then((imgs) => { tirasBichinhoRef.current = Object.fromEntries(biomas.map((bi, i) => [bi, imgs[i]])); });
  }, [biblioteca]);

  const aoEvento = useCallback((ev: { tipo: string; id?: string; cena?: string; mensagem?: string }) => {
    if (ev.tipo === "cena" && ev.cena) setCena(ev.cena);
    if (ev.tipo === "erro") setErro(ev.mensagem || "erro");
    if (ev.tipo === "parada" && ev.id) {
      motorRef.current?.pausar();
      const id = ev.id;
      aoAtualizar((s) => {
        const s2 = entrarParada(s, id);
        return paradaDe(s2, id)?.tipo === "monstro" ? reservarExercicio(s2) : s2;
      });
    }
    if (ev.tipo === "professor") {
      motorRef.current?.pausar();
      aoAtualizar((s) => concluirSessao(s, Date.now()));
    }
  }, [aoAtualizar]);

  // o motor vive enquanto a aba está na frente; o estado do mapa é da sessão (fica guardado na aba)
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    let vivo = true;
    const motor = criarMotorMapa({
      canvas, mapa: sessaoRef.current.mapa,
      arquivos: { imagem: (n: string) => biblioteca.imagem(n), esquecer: (n: string) => biblioteca.esquecer(n) },
      atlas: () => atlasRef.current,
      opcoes: () => ({ raioNevoa: sessaoRef.current.treino.nevoa, velocidade: sessaoRef.current.opcoes.velocidade, biomasAbertos: biomasAbertos(sessaoRef.current), professor: profRef.current, professorTiras: tirasProfRef.current, bichinhoTiras: tirasBichinhoRef.current, professorDesenho: ajusteProfRef.current }),
      paradas: (c: string) => paradasPendentes(sessaoRef.current, c),
      professorVisivel: () => professorVisivel(sessaoRef.current),
      bichinhos: (c: string) => bichinhosDaCena(sessaoRef.current, c),
      aoEvento,
    });
    motorRef.current = motor;
    motor.iniciar().then(() => { if (vivo && sessaoRef.current.encontro) motor.pausar(); }, (e: Error) => { if (vivo) setErro(e.message); });
    // só para os testes no servidor de desenvolvimento (npm run dev): leva o personagem a um ponto. Não existe no site.
    if (import.meta.env.DEV) (window as unknown as { __terraKids?: unknown }).__terraKids = {
      irPara: (c: string, x: number, y: number) => motor.irPara(c, x, y), get cena() { return motor.cenaAtual; },
      get posicao() { return motor.posicao; }, get musica() { return musicaRef.current ? { estado: musicaRef.current.estado, ...musicaRef.current.diagnostico } : null; }, get iris() { return motor.iris; }, get veu() { return motor.veuRoxo; }, get professor() { return motor.professorQuadro; }, get bichinhos() { return motor.bichinhosDesenhados; }, get paradasDesenhadas() { return motor.paradasDesenhadas; },
      get aviso() { return motor.avisoSaida; }, get avisos() { return motor.avisosSaida; }, get minimapa() { return motor.minimapa; }, ajustarProfessor: (a: { cicloSempre: boolean; escala: number; descerPx: number } | null) => { ajusteProfRef.current = a; }, get nevoaNaTela() { return motor.nevoaNaTela; },
      nevoaEm: (c: string, x: number, y: number) => motor.nevoaEm(c, x, y), pontoDaTela: (px: number, py: number) => motor.pontoDaTela(px, py),
    };
    return () => { vivo = false; motor.destruir(); motorRef.current = null; };
  }, [biblioteca, aoEvento]);

  // fechou a parada (terminou ou saiu do baú): o mapa volta a andar
  const aberta = sessao.encontro;
  useEffect(() => { if (!aberta) motorRef.current?.continuar(); }, [aberta]);

  // música do lugar (dentro da parada, a área de zoom escolhe)
  // o botão muda pelo ouvir(): tocar() avisa quando o estado muda
  useEffect(() => { if (!aberta) musica?.tocar(musicaDa(cena)); }, [cena, aberta, musica]);

  const pl = calcularPlacar(sessao);
  const p = aberta ? paradaDe(sessao, aberta.paradaId) : null;
  return (
    <div className="kj-mapa" data-kids="mapa" data-cena={cena}>
      <canvas ref={canvasRef} className="kj-canvas" />
      <aside className="kj-placar" data-kids="placar" aria-live="polite">
        <div className="kj-placar-linha"><span>🧰 Baús</span><strong data-kids="placar-baus">{pl.baus.feitos} de {pl.baus.total}</strong></div>
        <div className="kj-placar-linha"><span>👾 Monstros</span><strong data-kids="placar-monstros">{pl.monstros.feitos} de {pl.monstros.total}</strong></div>
        <div className="kj-placar-linha"><span>⭐ Figurinha</span><strong data-kids="placar-figurinha">{pl.figurinha.feitos ? "achada!" : "falta"}</strong></div>
        {pl.achados.length > 0 && (
          <ul className="kj-achados">
            {pl.achados.map((a, i) => <li key={i}>{ROTULO[a.tipo as keyof typeof ROTULO]}{a.tipo === "monstro" && a.resultado === "foi-embora" ? " (foi embora)" : ""} — {NOME_BIOMA[a.bioma]}</li>)}
          </ul>
        )}
        {pl.ultimoFaltando && <p className="kj-dica" data-kids="ultimo">Falta 1: {ROTULO[pl.ultimoFaltando.tipo as keyof typeof ROTULO]} no {NOME_BIOMA[pl.ultimoFaltando.bioma]}</p>}
        {pl.tudoFeito && <p className="kj-dica" data-kids="volte-vila">Volte à Vila e fale com o Professor Terrinha!</p>}
        {sessao.opcoes.modoTeste && <button type="button" className="secondary kj-pequeno" onClick={() => { revelarMapaInteiro(sessao.mapa); motorRef.current?.nevoaMudou(); }}>Revelar o mapa (teste)</button>}
      </aside>
      {musica && (
        <button type="button" className="kj-som" data-kids="musica" data-ligada={somLigado ? "sim" : "nao"} data-som={som} aria-pressed={somLigado}
          title={TEXTO_SOM[som].dica}
          onClick={() => { if (som === "bloqueada") musica.ligar(); else if (musica.ligada) musica.desligar(); else musica.ligar(); }}>
          {TEXTO_SOM[som].texto}
        </button>
      )}
      {erro && <div className="kj-aviso" role="alert">{erro}</div>}
      {aberta && p && (
        <AreaZoom key={p.id} sessao={sessao} parada={p} biblioteca={biblioteca} atlas={atlas} musica={musica} lugares={lugares} aoAtualizar={aoAtualizar} />
      )}
    </div>
  );
}
