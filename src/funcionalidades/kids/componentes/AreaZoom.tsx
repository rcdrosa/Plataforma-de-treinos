"use client";
// Jogo Kids: a área de zoom de uma parada (por cima do mapa, que fica pausado).
//   Baú: charada -> teclado numérico (senha de 2 dígitos; errou: "Quase! Procure de novo", sem limite) -> o BLOCO da vez
//        (relato de 23/12/2026 02:26: séries e um ou mais exercícios, na ordem). Com 1 série, um clique só ("Acabei o
//        exercício"; com 2 ou mais exercícios, "Acabei o bloco"). Com 2 ou mais séries, o contador de voltas («Circo dos
//        5 ajustes», item 1): «Volta 1 de 3» e «Acabei a volta», ou, um exercício por vez, «Agachamento: vez 1 de 3» e
//        «Acabei esta vez»; só o último passo diz «Acabei o bloco» e conclui. O passo fica em encontro.passo (vai na
//        partida salva). Sem gemas. Dá para sair antes da senha ("Volto depois").
//   Monstro: a cena fica amaldiçoada e a música troca para a do monstro do bioma; exercício -> "Acabei o exercício"
//        -> pedra, papel e tesoura (no máximo 2 partidas; perdeu a 1ª: tarefinha e "Fiz!"). O monstro de cada bioma
//        vem das tiras monstro_<bioma>_{base,jokenpo,reacoes,derrotado}.png (sem elas, o monstro provisório). A
//        maldição sai ao derrotar o monstro e, se AMALDICOADO_VOLTA_SE_MONSTRO_VAI_EMBORA, também quando ele vai embora.
//   Figurinha: "Você encontrou uma figurinha!" com X.
// Arte: zoom_<bioma>_<n>.jpg e zoom_<bioma>_<n>_maldito.jpg; sem elas, um recorte ampliado do cenário.
import { useEffect, useRef, useState } from "react";
import { AMALDICOADO_VOLTA_SE_MONSTRO_VAI_EMBORA, CENAS, LUGARES_PARADA, PERSONAGENS } from "../config/temporada-1.mjs";
import type { Biblioteca } from "../arquivos-kids.mjs";
import { bauDaParada, concluirExercicioMonstro, concluirTarefinha, conferirSenha, novoEncontroMonstro, textoTarefinha, type EstadoMonstro } from "../encontros.mjs";
import type { LugarBauLido } from "../repositorio-kids.mjs";
import { criarCenaZoom, recorteDoCenario, versaoMaldita, type CenaZoom } from "../motor/cena-zoom.mjs";
import type { Musica } from "../motor/musica.mjs";
import { atlasProvisorio } from "../motor/desenhos.mjs";
import { arquivosDoMonstro } from "../motor/sprites.mjs";
import { atualizarEncontro, avancarPasso, NOME_BIOMA, passoAtual, reservarExercicio, sairDaParada, terminarParada, type Parada, type Sessao } from "../sessao.mjs";
import { passoDoBloco, type BlocoTreino, type PassoDoBloco } from "../itens-treino.mjs";
import { Iris } from "./Iris";
import { PedraPapelTesoura, type TirasJokenpo } from "./PedraPapelTesoura";

type Fundo = { fundo: CanvasImageSource; maldito: CanvasImageSource | null };

/**
 * O passo da vez do bloco do baú ou do monstro: com 1 exercício, uma frase ("10 repetições de Agachamento" ou
 * "Volta 1 de 3: 10 repetições de Agachamento"); com 2 ou mais, o título («Volta 1 de 3», «Agachamento: vez 1 de 3»
 * ou, com 1 série, «Bloco: 1 volta»), o aviso e os exercícios na ordem (na sequência, o da vez em destaque).
 */
function TextoDoBloco({ bloco, p }: { bloco: BlocoTreino | null; p: PassoDoBloco }) {
  const marcas = { "data-passo": p.passo + 1, "data-passos": p.total };
  if (!p.titulo) return <p className="kj-exercicio" data-kids="texto-exercicio" {...marcas}>{p.linhas[0] ?? ""}</p>;
  return (
    <div className="kj-exercicio" data-kids="texto-exercicio" data-modo={bloco?.modo ?? "voltas"} {...marcas}>
      <div data-kids="titulo-bloco">{p.titulo}</div>
      {p.aviso && <div className="kj-bloco-aviso" data-kids="aviso-modo">{p.aviso}:</div>}
      <ol className="kj-bloco-lista">{p.linhas.map((l, i) => <li key={i} className={i === p.destaque ? "kj-bloco-vez" : undefined} aria-current={i === p.destaque ? "step" : undefined} data-kids={i === p.destaque ? "exercicio-da-vez" : undefined}>{l}</li>)}</ol>
    </div>
  );
}

export function AreaZoom({ sessao, parada, biblioteca, atlas, musica, lugares, aoAtualizar }: { sessao: Sessao; parada: Parada; biblioteca: Biblioteca; atlas: CanvasImageSource | null; musica: Musica | null; lugares: readonly LugarBauLido[]; aoAtualizar: (mudar: (s: Sessao) => Sessao) => void }) {
  // o lugar do mundo real do baú: o retrato guardado na parada (M-20261225-02); a senha tem o tamanho dela (2 na demonstração)
  const bau = bauDaParada(parada, lugares);
  const tamanhoSenha = bau.senha.length;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cenaRef = useRef<CenaZoom | null>(null);
  const trava = useRef(false);
  // efeito de câmera: abre ao entrar; ao sair, fecha e só então a parada termina (trava síncrona: um clique só)
  const [iris, setIris] = useState<"abrindo" | "fechando" | null>("abrindo");
  const saindo = useRef<((s: Sessao) => Sessao) | null>(null);
  const enc = sessao.encontro!;
  const [fundo, setFundo] = useState<Fundo | null>(null);
  const [pronto, setPronto] = useState(Boolean(enc.chegou));
  const [digitado, setDigitado] = useState("");
  const [aviso, setAviso] = useState("");
  const jaChegou = useRef(Boolean(enc.chegou));
  const monstro: EstadoMonstro | null = parada.tipo === "monstro" ? (enc.monstro || novoEncontroMonstro(parada.sequencia ?? 0)) : null;
  const amaldicoado = parada.tipo === "monstro" && (monstro?.fase !== "fim" || (monstro.resultado === "foi-embora" && !AMALDICOADO_VOLTA_SE_MONSTRO_VAI_EMBORA));
  const [tiras, setTiras] = useState<TirasJokenpo | null>(null);
  const bioma = CENAS.find((c) => c.id === parada.bioma);
  // o BLOCO da vez (o índice fica em enc.exercicio): inteiro, na ordem, com o aviso do modo quando tem 2 ou mais exercícios
  const bloco: BlocoTreino | null = enc.exercicio !== null && enc.exercicio !== undefined ? sessao.treino.itens[enc.exercicio] ?? null : null;
  // o passo da vez (volta ou vez): o botão avança; só no último ele conclui a parada
  const passo = passoDoBloco(bloco, passoAtual(sessao));
  // (a mesma trava de 400 ms do monstro: um toque duplo em «Acabei a volta» não pula a volta seguinte nem conclui o bloco)
  const proximoPasso = () => uma(() => aoAtualizar((s) => avancarPasso(s)));

  // 1) a arte do lugar (ou o recorte do cenário)
  useEffect(() => {
    let vivo = true;
    const nome = `zoom_${parada.bioma}_${parada.n}`;
    (async () => {
      const base = await biblioteca.imagem(`${nome}.jpg`);
      if (base) {
        const mal = await biblioteca.imagem(`${nome}_maldito.jpg`);
        return { fundo: base, maldito: mal || versaoMaldita(base) };
      }
      const cenario = await biblioteca.imagem(`${parada.bioma}_ia.webp`);
      if (!cenario) throw new Error("cenário não carregou");
      return { fundo: recorteDoCenario(cenario, parada.x, parada.y), maldito: recorteDoCenario(cenario, parada.x, parada.y, true) };
    })().then((f) => { if (vivo) setFundo(f); }, () => { if (vivo) setPronto(true); });
    return () => { vivo = false; };
  }, [biblioteca, parada]);

  // 2) a cena animada
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas || !fundo) return;
    let vivo = true;
    const artes = { bau: null as HTMLImageElement | null, bauAberto: null as HTMLImageElement | null, monstro: null as HTMLImageElement | null, figurinha: null as HTMLImageElement | null, monstroBase: null as HTMLImageElement | null, monstroDerrotado: null as HTMLImageElement | null };
    const tirasMonstro = arquivosDoMonstro(parada.bioma);
    void Promise.all([biblioteca.imagem("bau.png"), biblioteca.imagem("bau_aberto.png"), biblioteca.imagem(`monstro_${parada.bioma}.png`), biblioteca.imagem("figurinha.png"), biblioteca.imagem(tirasMonstro.base), biblioteca.imagem(tirasMonstro.derrotado)])
      .then(([a, b, c, d, e, f]) => { artes.bau = a; artes.bauAberto = b; artes.monstro = c; artes.figurinha = d; artes.monstroBase = e; artes.monstroDerrotado = f; });
    const lugar = (LUGARES_PARADA[parada.bioma as keyof typeof LUGARES_PARADA] || []).find((l) => l.n === parada.n) as { cena?: { caminho: number[][]; evento: number[] } } | undefined;
    const cena = criarCenaZoom({
      canvas, fundo: fundo.fundo, fundoMaldito: fundo.maldito, parada, cena: lugar?.cena, atlas, artes, jaChegou: jaChegou.current,
      aoPronto: () => { if (!vivo) return; setPronto(true); aoAtualizar((s) => atualizarEncontro(s, { chegou: true })); },
    });
    cenaRef.current = cena;
    return () => { vivo = false; cena.destruir(); cenaRef.current = null; };
  }, [fundo, biblioteca, parada, atlas, aoAtualizar]);

  // 2b) as tiras do pedra, papel e tesoura (monstro do bioma e unicórnio na cor do personagem)
  const personagem = sessao.praticante.personagem;
  useEffect(() => {
    if (parada.tipo !== "monstro") return;
    let vivo = true;
    const t = arquivosDoMonstro(parada.bioma);
    const matiz = PERSONAGENS.find((p) => p.id === personagem)?.provisorio.matiz ?? 0;
    void Promise.all([biblioteca.imagem(t.jokenpo), biblioteca.imagem(t.reacoes), biblioteca.imagem("unicornio_jokenpo.png"), biblioteca.imagem("unicornio_reacoes.png")])
      .then(([mj, mr, uj, ur]) => {
        if (!vivo || !mj || !mr || !uj || !ur) return; // falta alguma: fica o jokenpô de mãozinhas
        setTiras({ monstroJokenpo: mj, monstroReacoes: mr, uniJokenpo: atlasProvisorio(uj, matiz) ?? uj, uniReacoes: atlasProvisorio(ur, matiz) ?? ur });
      }, () => {});
    return () => { vivo = false; };
  }, [biblioteca, parada.tipo, parada.bioma, personagem]);

  // 3) maldição, baú aberto, monstro saindo — e a música
  const bauAberto = parada.tipo === "bau" && enc.etapa === "exercicio";
  const fimMonstro = monstro?.fase === "fim" ? monstro.resultado : null;
  useEffect(() => { cenaRef.current?.definir({ amaldicoado, bauAberto, monstro: fimMonstro || "presente" }); }, [amaldicoado, bauAberto, fimMonstro, fundo]);
  useEffect(() => { musica?.tocar((amaldicoado ? bioma?.musicaMonstro : bioma?.musica) ?? null, amaldicoado); }, [amaldicoado, bioma, musica]);

  function uma(acao: () => void) {
    if (trava.current) return;
    trava.current = true;
    acao();
    window.setTimeout(() => { trava.current = false; }, 400);
  }
  const mudarMonstro = (m: EstadoMonstro) => aoAtualizar((s) => atualizarEncontro(s, { monstro: m }));
  function sair(mudar: (s: Sessao) => Sessao) {
    if (saindo.current) return;
    saindo.current = mudar;
    setIris("fechando");
  }
  function irisTerminou() {
    if (iris === "fechando" && saindo.current) aoAtualizar(saindo.current);
    else setIris(null);
  }

  function tentarSenha() {
    if (digitado.length !== tamanhoSenha) return;
    if (conferirSenha(bau, digitado)) {
      setAviso("");
      aoAtualizar((s) => atualizarEncontro(reservarExercicio(s), { etapa: "exercicio" }));
    } else { setAviso("Quase! Procure de novo."); setDigitado(""); }
  }
  // teclado: números digitam a senha; Enter confirma
  useEffect(() => {
    if (!pronto || parada.tipo !== "bau" || enc.etapa !== "charada") return;
    const tecla = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) { setAviso(""); setDigitado((d) => (d.length >= tamanhoSenha ? d : d + e.key)); }
      else if (e.key === "Backspace") setDigitado((d) => d.slice(0, -1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [pronto, parada.tipo, enc.etapa, tamanhoSenha]);

  return (
    <div className="kj-zoom" data-kids="area-zoom" data-tipo={parada.tipo} data-amaldicoado={amaldicoado ? "sim" : "nao"}>
      <canvas ref={canvasRef} className="kj-zoom-canvas" />
      <div className="kj-zoom-titulo">{NOME_BIOMA[parada.bioma]}</div>
      {pronto && parada.tipo === "bau" && enc.etapa === "charada" && (
        <div className="kj-painel" data-kids="painel-bau">
          <h2>Um baú trancado!</h2>
          <p className="kj-charada" data-kids="charada">{bau.charada}</p>
          <p>Ache o número de {tamanhoSenha === 1 ? "1 dígito" : `${tamanhoSenha} dígitos`} e digite aqui:</p>
          <div className="kj-visor" data-kids="visor" data-tamanho={tamanhoSenha}>{digitado.padEnd(tamanhoSenha, "_")}</div>
          <div className="kj-teclado">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"].map((t) => (
              <button key={t} type="button" data-tecla={t} onClick={() => {
                if (t === "⌫") setDigitado((d) => d.slice(0, -1));
                else if (t === "OK") tentarSenha();
                else { setAviso(""); setDigitado((d) => (d.length >= tamanhoSenha ? d : d + t)); }
              }}>{t}</button>
            ))}
          </div>
          {aviso && <p className="kj-erro" role="alert" data-kids="quase">{aviso}</p>}
          <button type="button" className="secondary" data-kids="volto-depois" onClick={() => sair((s) => sairDaParada(s))}>Volto depois</button>
        </div>
      )}
      {pronto && parada.tipo === "bau" && enc.etapa === "exercicio" && (
        <div className="kj-painel" data-kids="exercicio">
          <h2>O baú abriu! 🧰</h2>
          <TextoDoBloco bloco={bloco} p={passo} />
          <button type="button" className="primary kj-grande" data-kids="acabei" data-ultimo={passo.ultimo ? "sim" : "nao"} onClick={() => (passo.ultimo ? uma(() => sair((s) => terminarParada(s, "aberto", Date.now()))) : proximoPasso())}>{passo.botao}</button>
        </div>
      )}
      {pronto && monstro && monstro.fase === "exercicio" && (
        <div className="kj-painel kj-painel-monstro" data-kids="exercicio">
          <h2>Um monstro apareceu! 👾</h2>
          <p>O monstro desafia você:</p>
          <TextoDoBloco bloco={bloco} p={passo} />
          <button type="button" className="primary kj-grande" data-kids="acabei" data-ultimo={passo.ultimo ? "sim" : "nao"} onClick={() => (passo.ultimo ? uma(() => mudarMonstro(concluirExercicioMonstro(monstro))) : proximoPasso())}>{passo.botao}</button>
        </div>
      )}
      {pronto && monstro && monstro.fase === "jogar" && (
        <PedraPapelTesoura estado={monstro} tiras={tiras} onTerminar={mudarMonstro} />
      )}
      {pronto && monstro && monstro.fase === "tarefinha" && (
        <div className="kj-painel kj-painel-monstro" data-kids="tarefinha">
          <h2>O monstro ganhou esta!</h2>
          <p>Tarefinha para a revanche:</p>
          <p className="kj-exercicio">{textoTarefinha(parada.tarefinha ?? 0)}</p>
          <button type="button" className="primary kj-grande" data-kids="fiz" onClick={() => uma(() => mudarMonstro(concluirTarefinha(monstro)))}>Fiz!</button>
        </div>
      )}
      {pronto && monstro && monstro.fase === "fim" && (
        <div className="kj-painel" data-kids="fim-monstro" data-resultado={monstro.resultado ?? ""}>
          <h2>{monstro.resultado === "derrotado" ? "Você derrotou o monstro! ⭐" : "O monstro diz: Siga sua jornada!"}</h2>
          {monstro.resultado !== "derrotado" && <p>Ele foi embora. A maldição passou.</p>}
          <button type="button" className="primary kj-grande" data-kids="continuar" onClick={() => sair((s) => terminarParada(s, monstro.resultado === "derrotado" ? "derrotado" : "foi-embora", Date.now()))}>Continuar</button>
        </div>
      )}
      {pronto && parada.tipo === "figurinha" && (
        <div className="kj-painel kj-figurinha" role="dialog" aria-label="Figurinha" data-kids="figurinha">
          <button type="button" className="kj-x" aria-label="Fechar" data-kids="fechar-figurinha" onClick={() => sair((s) => terminarParada(s, "achada", Date.now()))}>✕</button>
          <h2>Você encontrou uma figurinha! ⭐</h2>
          <p>Peça a sua figurinha ao professor.</p>
        </div>
      )}
      {iris && <Iris key={iris} fase={iris} aoTerminar={irisTerminou} />}
    </div>
  );
}
