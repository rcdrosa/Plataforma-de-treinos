"use client";
// Planeta Terrinha (Jogo Kids, Temporada 1): tela cheia dentro do cartão da área logada.
// Fluxo: PIN do Professor -> administração (não precisa dos arquivos do jogo) -> "▶ Começar o jogo" -> "Quem vai
// jogar agora?" -> carregando (os arquivos ficam na memória pelo resto da visita) -> o bichinho de cada criança ->
// dado -> jogo -> Professor Terrinha -> conclusão.
// Várias crianças: uma aba para cada; trocar de aba pausa a outra e guarda tudo (sem PIN). Voltar do jogo para a
// administração pede o PIN. "+ Adicionar criança" passa pelo PIN e pela janela "Quem vai jogar agora?".
// Recarregou a página no meio do jogo: volta direto para o jogo (grupo guardado neste navegador), sem PIN.
// Partida salva (D6): sozinha ao fim de cada parada, no OK do dado e ao trocar de aba (silenciosa: se falha, tenta de
// novo na próxima e mostra um aviso discreto), e no "Sair › Continuar mais tarde". "Sair" vale só para as crianças
// marcadas no "Quem sai?" (com uma criança, para ela); as outras continuam jogando (saida.mjs).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { baseDoSite } from "../../../app/rotas.mjs";
import { PERSONAGENS } from "../config/temporada-1.mjs";
import { abaAtiva, adicionarAba, ativarAba, atualizarAba, CHAVE_JOGO, criarGrupo, fecharAba, grupoDoTexto, grupoParaTexto, pausarTudo, retomarAtiva, tempos, tirarAba, type Grupo } from "../abas.mjs";
import { baixarArquivos, criarBiblioteca, fonteLocal, fonteSupabase, type Biblioteca } from "../arquivos-kids.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase, type LugarBauLido } from "../repositorio-kids.mjs";
import { erroDosBiomas } from "../biomas-treino.mjs";
import { itensLidos } from "../itens-treino.mjs";
import { codigosDosBaus, idsDosBaus, posicaoSemRepetir } from "../lugares-baus.mjs";
import { criarSessao, textoDuracao, type Opcoes, type Praticante, type Sessao, type Treino } from "../sessao.mjs";
import { reiniciarSessoes, sessoesParaReiniciar, trocarNoGrupo } from "../reinicio.mjs";
import { abasQuePodemSair, continuarAbas, encerrarAbas, erroDasFalhas, escolherAbas, ninguemSobrou, tirarAbas } from "../saida.mjs";
import { dividirMissao, sementeNova } from "../missao.mjs";
import { revelarMapaInteiro } from "../motor/motor-mapa.mjs";
import { atlasProvisorio } from "../motor/desenhos.mjs";
import { CHAVE_MUSICA, criarMusica } from "../motor/musica.mjs";
import { AdminKids } from "./admin/AdminKids";
import type { EscolhaJogo } from "./admin/JanelaQuemJoga";
import { CarregandoKids } from "./CarregandoKids";
import { JanelaSair } from "./JanelaSair";
import { TelaPinKids } from "./TelaPinKids";
import { TelaPersonagem } from "./TelaPersonagem";
import { TelaDado } from "./TelaDado";
import { JogoMapa } from "./JogoMapa";
import { TelaConclusao } from "./TelaConclusao";
import { MiniPersonagem } from "./MiniPersonagem";
// o estilo (kids.css) é carregado em src/app/layout.tsx, como os outros

type Carga = { estado: "baixando"; feitos: number; total: number } | { estado: "erro"; mensagem: string } | { estado: "pronto" };
/** O que vai entrar no jogo depois da carga: partidas para continuar e crianças novas (que ainda escolhem o bichinho). */
type Pendente = {
  continuar: Sessao[];
  novas: Array<{ crianca: Praticante; treino: Treino; filaItemId: string | null; personagem: string; baus: { lugares: LugarBauLido[]; posicao: number } }>;
  opcoes: Opcoes; revelar: boolean;
};
type Tela =
  | { t: "pin"; depois: "admin" | "quem-joga" }
  | { t: "admin"; quemJoga: boolean }
  | { t: "carregando"; pendente: Pendente | null }
  | { t: "personagens"; pendente: Pendente; indice: number }
  | { t: "jogo" };

export const TITULO_KIDS = "Planeta Terrinha";

function idNovo() {
  return globalThis.crypto.randomUUID();
}

// Duas abas do NAVEGADOR com o jogo aberto se sobrescreviam (cada uma grava o grupo inteiro a cada 3 s; ao recarregar,
// as crianças de uma delas sumiam). Uma trava do navegador (Web Locks) deixa só uma aba com o jogo: a outra mostra
// o aviso, não lê nem grava nada, e assume sozinha quando a primeira fecha ou sai do jogo.
const TRAVA_ABA = "terra-kids-jogo";
type Dono = "verificando" | "sim" | "outra-aba";

function useTravaDaAba(): Dono {
  // navegador sem a trava: segue como antes (uma aba só, por combinação)
  const [dono, setDono] = useState<Dono>(() => (typeof navigator !== "undefined" && !navigator.locks ? "sim" : "verificando"));
  useEffect(() => {
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (!locks) return;
    const parar = new AbortController();
    let ativo = true;
    let soltar: () => void = () => {};
    // trava concedida depois de sair do jogo (ou de o React desmontar e montar de novo): solta na hora
    const segurar = () => {
      if (!ativo) return Promise.resolve();
      setDono("sim");
      return new Promise<void>((resolve) => { soltar = resolve; });
    };
    void locks.request(TRAVA_ABA, { ifAvailable: true }, (trava) => {
      if (trava) return segurar();
      if (!ativo) return undefined;
      setDono("outra-aba");
      // espera a outra aba largar o jogo e assume
      void locks.request(TRAVA_ABA, { signal: parar.signal }, segurar).catch(() => { /* saiu do jogo antes */ });
      return undefined;
    });
    return () => { ativo = false; parar.abort(); soltar(); };
  }, []);
  return dono;
}

export default function KidsJogo(props: { supabase: SupabaseClient | null; onMenu: () => void }) {
  const dono = useTravaDaAba();
  // título da aba do navegador enquanto o Planeta Terrinha está aberto
  useEffect(() => { const antes = document.title; document.title = TITULO_KIDS; return () => { document.title = antes; }; }, []);
  if (dono === "sim") return <JogoKidsDestaAba {...props} />;
  return (
    <div className="kj-tela" data-kids={dono === "outra-aba" ? "outra-aba" : "verificando"}>
      <div className="kj-cartao kj-centro">
        {dono === "outra-aba" ? (
          <>
            <h2>O Planeta Terrinha já está aberto em outra aba</h2>
            <p>Use a outra aba do navegador. Esta aqui não grava nada, para não apagar as crianças de lá.</p>
            <p>Se você fechar a outra aba, o jogo abre aqui sozinho.</p>
          </>
        ) : <p>Abrindo o Planeta Terrinha…</p>}
        <button type="button" className="secondary" data-menu-botao onClick={props.onMenu}>← Menu</button>
      </div>
    </div>
  );
}

/** A última escolha de bichinho da criança (guardada na cópia da sessão), para vir marcada. */
function ultimoPersonagem(linhas: Array<{ fim?: string | null; missao?: unknown }>, padrao: string) {
  let melhor: { fim: string; personagem: string } | null = null;
  for (const l of linhas) {
    const p = (l.missao as { personagem?: unknown } | null | undefined)?.personagem;
    if (typeof p === "string" && typeof l.fim === "string" && (!melhor || l.fim > melhor.fim)) melhor = { fim: l.fim, personagem: p };
  }
  return melhor?.personagem ?? padrao;
}

function JogoKidsDestaAba({ supabase, onMenu }: { supabase: SupabaseClient | null; onMenu: () => void }) {
  const repo = useMemo(() => criarRepositorioKids(supabase ? remotoKidsSupabase(supabase) : remotoKidsLocal(appStorage)), [supabase]);
  const fonte = useMemo(() => (supabase ? fonteSupabase(supabase) : fonteLocal(baseDoSite())), [supabase]);
  // O jogo guardado é lido JÁ na abertura (antes de qualquer gravação: gravar o grupo vazio apagaria as crianças).
  const [inicial] = useState(() => grupoDoTexto(appStorage.getItem(CHAVE_JOGO) || ""));
  const [grupo, setGrupoEstado] = useState<Grupo>(inicial);
  const grupoRef = useRef<Grupo>(inicial);
  const [tela, setTela] = useState<Tela>(() => (inicial.abas.length ? { t: "carregando", pendente: null } : { t: "pin", depois: "admin" }));
  // o que entra no jogo quando a carga terminar (lido no fim do download, fora do desenho da tela)
  const pendenteDaCarga = useRef<Pendente | null>(null);
  const [jogadores, setJogadores] = useState<string[]>([]);
  const [avisoAdmin, setAvisoAdmin] = useState("");
  const [chaveAdmin, setChaveAdmin] = useState(0);
  const travaComecar = useRef(false);
  const [tentativa, setTentativa] = useState(0);
  const [carga, setCarga] = useState<Carga>({ estado: "baixando", feitos: 0, total: 0 });
  const [biblioteca, setBiblioteca] = useState<Biblioteca | null>(null);
  const [vila, setVila] = useState<HTMLImageElement | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [sair, setSair] = useState(false);
  // Sair › Reiniciar partida: primeiro o PIN do Professor, depois o "Tem certeza?"
  const [reinicio, setReinicio] = useState<null | "pin" | "confirmar">(null);
  // as sessões que ainda faltam reiniciar (as de quando o PIN foi conferido; depois de uma falha, só as que falharam)
  const faltamReiniciar = useRef<string[]>([]);
  // as crianças marcadas no "Quem sai?" quando o reinício foi pedido
  const pedidoReinicio = useRef<string[]>([]);
  const [avisoPartida, setAvisoPartida] = useState("");
  // a lista dos baús (M-20261225-02): só para a partida de antes deste lote (sem o retrato na parada); sem ela, a de
  // demonstração. As sessões novas guardam o retrato de cada baú.
  const [lugaresBaus, setLugaresBaus] = useState<LugarBauLido[]>([]);
  useEffect(() => { let vivo = true; repo.lugaresDosBaus().then((r) => { if (vivo) setLugaresBaus(r.lugares); }, () => {}); return () => { vivo = false; }; }, [repo]);
  // atlas de cada bichinho (arte real ou provisória), carregados uma vez quando os arquivos chegam
  const [atlas, setAtlas] = useState<Map<string, CanvasImageSource>>(() => new Map());
  // a escolha do botão da música é lembrada neste navegador (G2; chave "exclude" do catálogo do backup)
  const musica = useMemo(() => (biblioteca ? criarMusica((nome) => biblioteca.bytes(nome), { ler: () => appStorage.getItem(CHAVE_MUSICA), gravar: (v) => appStorage.setItem(CHAVE_MUSICA, v) }, (nome) => biblioteca.tem(nome)) : null), [biblioteca]);

  const guardar = useCallback((g: Grupo) => {
    try { appStorage.setItem(CHAVE_JOGO, grupoParaTexto(g, Date.now())); } catch { /* armazenamento cheio: o jogo continua, só não guarda */ }
  }, []);
  const setGrupo = useCallback((mudar: (g: Grupo) => Grupo) => {
    const novo = mudar(grupoRef.current);
    grupoRef.current = novo;
    setGrupoEstado(novo);
    guardar(novo);
  }, [guardar]);

  const entrarNoJogo = useCallback((p: Pendente) => {
    setGrupo((g0) => {
      let g = pausarTudo(g0, Date.now());
      let primeira: string | null = null;
      for (const s of p.continuar) {
        if (g.abas.some((x) => x.praticante.id === s.praticante.id)) continue;
        g = adicionarAba(g, s, Date.now()); primeira ??= s.id;
      }
      for (const n of p.novas) {
        if (g.abas.some((x) => x.praticante.id === n.crianca.id)) continue;
        const sessao = criarSessao({ id: idNovo(), praticante: { id: n.crianca.id, nome: n.crianca.nome, personagem: n.personagem }, treino: n.treino, filaItemId: n.filaItemId, opcoes: p.opcoes, semente: sementeNova(), baus: n.baus });
        if (p.revelar) revelarMapaInteiro(sessao.mapa);
        g = adicionarAba(g, sessao, Date.now()); primeira ??= sessao.id;
      }
      if (primeira) g = ativarAba({ ...g, ativa: null }, primeira, Date.now());
      return retomarAtiva(g, Date.now());
    });
    setTela({ t: "jogo" });
  }, [setGrupo]);

  // Reabriu a página com o jogo guardado: a sessão de alguma aba já tem linha (encerrada ou começada de novo em outro
  // aparelho)? Confere enquanto os arquivos baixam; essa aba não volta para o jogo. Sem resposta da nuvem, a aba fica.
  const conferencia = useRef<Promise<string[]> | null>(null);
  useEffect(() => {
    if (!inicial.abas.length || conferencia.current) return;
    conferencia.current = (async () => {
      const encerradas: string[] = [];
      for (const s of inicial.abas) {
        if (s.fase === "fim") continue;
        try { if ((await repo.listarSessoes(s.praticante.id)).some((r) => r.id === s.id)) encerradas.push(s.id); } catch { /* fica */ }
      }
      return encerradas;
    })();
  }, [inicial, repo]);
  const voltarAoJogoGuardado = useCallback(async () => {
    const encerradas = (await conferencia.current) ?? [];
    if (encerradas.length) {
      const nomes = grupoRef.current.abas.filter((s) => encerradas.includes(s.id)).map((s) => s.praticante.nome);
      setGrupo((g) => encerradas.reduce((x, id) => tirarAba(x, id, Date.now()), g));
      if (nomes.length) setAvisoAdmin(`A partida de ${nomes.join(" e ")} já foi encerrada em outro aparelho.`);
    }
    if (!grupoRef.current.abas.length) { setTela({ t: "pin", depois: "admin" }); return; }
    setGrupo((g) => retomarAtiva(g, Date.now()));
    setTela({ t: "jogo" });
  }, [setGrupo]);

  /** Depois da carga: crianças novas escolhem o bichinho; senão, direto para o jogo. */
  const seguirDepoisDaCarga = useCallback((p: Pendente | null) => {
    if (p && p.novas.length) { setTela({ t: "personagens", pendente: p, indice: 0 }); return; }
    if (p) entrarNoJogo(p);
    else void voltarAoJogoGuardado();
  }, [entrarNoJogo, voltarAoJogoGuardado]);

  // 1) baixar os arquivos do jogo (depósito privado com a sessão da equipe, ou a pasta local do .env.local), só quando
  //    alguém vai jogar; uma vez baixados, ficam na memória até sair do Planeta Terrinha.
  const precisaBaixar = tela.t === "carregando" && !biblioteca;
  useEffect(() => {
    if (!precisaBaixar) return;
    let vivo = true;
    baixarArquivos(fonte, ({ feitos, total }) => { if (vivo) setCarga({ estado: "baixando", feitos, total }); })
      .then((blobs) => {
        if (!vivo) return;
        setBiblioteca(criarBiblioteca(blobs));
        setCarga({ estado: "pronto" });
        seguirDepoisDaCarga(pendenteDaCarga.current);
      })
      .catch((erro) => {
        if (!vivo) return;
        const e = erro as { tipo?: string; nomes?: string[]; mensagem?: string };
        const mensagem = e?.tipo === "falta"
          ? `Faltam arquivos do jogo no depósito: ${(e.nomes || []).join(", ")}. Peça para enviar com npm run kids:enviar.`
          : /JWT|401|403|auth/i.test(String(e?.mensagem || ""))
            ? "A sessão da equipe caiu. Entre de novo e tente outra vez."
            : `Não consegui baixar os arquivos do jogo (${e?.mensagem || "erro"}).`;
        setCarga({ estado: "erro", mensagem });
      });
    return () => { vivo = false; };
  }, [precisaBaixar, fonte, tentativa, seguirDepoisDaCarga]);

  // a foto da Vila para a prévia da névoa da administração: da biblioteca, se já baixou; senão só ela, do depósito
  useEffect(() => {
    if (tela.t !== "admin" || vila) return;
    let vivo = true;
    let url = "";
    (async () => {
      if (biblioteca) return (await biblioteca.imagem("vila_ia.webp")) || (await biblioteca.imagem("thumb_vila.jpg"));
      const blob = await fonte.baixar("thumb_vila.jpg");
      if (!blob) return null;
      url = URL.createObjectURL(blob);
      const im = new Image();
      im.src = url;
      await im.decode();
      return im;
    })().then((im) => { if (vivo && im) setVila(im); }, () => { /* sem a foto: a prévia mostra um fundo liso */ });
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [tela.t, vila, biblioteca, fonte]);

  useEffect(() => () => { musica?.destruir(); }, [musica]);
  // Reabriu a página no meio do jogo: o navegador só deixa tocar depois de um gesto. A música volta no primeiro
  // clique ou tecla da criança (o botão da música cuida de si mesmo: ali o clique é para ligar ou desligar).
  useEffect(() => {
    if (!musica) return;
    const gesto = (e: Event) => {
      const alvo = e.target as Element | null;
      if (typeof alvo?.closest === "function" && alvo.closest("[data-kids=musica]")) return;
      musica.noGesto();
    };
    window.addEventListener("pointerdown", gesto, true);
    window.addEventListener("keydown", gesto, true);
    return () => { window.removeEventListener("pointerdown", gesto, true); window.removeEventListener("keydown", gesto, true); };
  }, [musica]);
  useEffect(() => () => { biblioteca?.liberar(); }, [biblioteca]);

  // relógio da barra de abas
  useEffect(() => { const id = window.setInterval(() => setAgora(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  // guarda a névoa e a posição (o motor mexe nelas sem passar pelo React) a cada 3 s e ao esconder a página
  useEffect(() => {
    const id = window.setInterval(() => guardar(grupoRef.current), 3000);
    const aoEsconder = () => { if (document.visibilityState === "hidden") guardar(grupoRef.current); };
    document.addEventListener("visibilitychange", aoEsconder);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", aoEsconder); guardar(pausarTudo(grupoRef.current, Date.now())); };
  }, [guardar]);

  useEffect(() => {
    if (!biblioteca) return;
    let vivo = true;
    for (const p of PERSONAGENS) {
      const arquivo = `personagem_${p.id}.png`;
      const carregar = biblioteca.tem(arquivo)
        ? biblioteca.imagem(arquivo)
        : biblioteca.imagem(p.provisorio.de).then((uni) => atlasProvisorio(uni, p.provisorio.matiz));
      void carregar.then((img) => { if (vivo && img) setAtlas((m) => new Map(m).set(p.id, img)); }, () => { /* sem a imagem: fica o quadrado vazio */ });
    }
    return () => { vivo = false; };
  }, [biblioteca]);
  // bichinho desconhecido (dado antigo ou de fora) usa o primeiro
  const atlasDe = useCallback((personagemId: string) => atlas.get(personagemId) ?? atlas.get(PERSONAGENS[0].id) ?? null, [atlas]);

  const ativa = abaAtiva(grupo);
  // Cada tela muda SÓ a sessão dela (pelo id), mesmo que a resposta chegue depois de trocar de aba: nada se mistura.
  // A função fica presa ao id da aba aberta (as telas são recriadas ao trocar de aba, pela key).
  const ativaId = ativa?.id ?? "";

  /** Salva a partida da criança sem atrapalhar o jogo (só com o 006); se falha, avisa de leve e tenta na próxima. */
  const autosalvar = useCallback((s: Sessao) => {
    if (s.fase !== "jogo") return;
    void repo.estado006()
      .then((com006) => (com006 ? repo.salvarPartida(s, Date.now()) : undefined))
      .then(() => setAvisoPartida(""), () => setAvisoPartida("⚠ A partida não foi salva agora; tento de novo na próxima parada."));
  }, [repo]);
  const feitas = (s: Sessao) => Object.values(s.estados).filter((e) => e.feita).length;

  const atualizarAtiva = useMemo(() => (mudar: (s: Sessao) => Sessao) => {
    let antes: Sessao | null = null, depois: Sessao | null = null;
    setGrupo((g) => { const s = g.abas.find((x) => x.id === ativaId); if (!s) return g; antes = s; depois = mudar(s); return atualizarAba(g, depois); });
    const a = antes as Sessao | null, d = depois as Sessao | null;
    // fim de uma parada (baú, monstro ou figurinha) ou o OK do dado: salva a partida
    if (a && d && d.fase === "jogo" && (a.fase !== "jogo" || feitas(d) > feitas(a))) autosalvar(d);
  }, [ativaId, setGrupo, autosalvar]);

  function trocarAba(id: string) {
    const saindo = abaAtiva(grupoRef.current);
    setGrupo((g) => retomarAtiva(ativarAba(g, id, Date.now()), Date.now()));
    // trocar de aba: salva a partida de quem fica para trás (a gravação já pausa o relógio na cópia)
    if (saindo && saindo.id !== id) autosalvar(saindo);
  }

  /** Depois de sair: ninguém sobrou -> administração (com PIN); senão a janela fecha e quem ficou continua, sem PIN. */
  function depoisDeSair() {
    if (ninguemSobrou(grupoRef.current)) {
      setGrupo(() => criarGrupo());
      setSair(false); setTela({ t: "pin", depois: "admin" });
      return;
    }
    setSair(false);
    setGrupo((g) => retomarAtiva(g, Date.now()));
  }
  /** Sair › Continuar mais tarde: salva a partida de cada criança escolhida (relato 02:33: só as marcadas saem). */
  async function continuarDepois(ids: string[]) {
    const agoraSair = Date.now();
    const g = pausarTudo(grupoRef.current, agoraSair);
    const sessoes = escolherAbas(g, ids);
    const r = await continuarAbas({ sessoes, todas: sessoes.length === abasQuePodemSair(g).length, repo, agora: agoraSair,
      aoSair: (id) => setGrupo((x) => tirarAbas(x, [id], Date.now())) });
    if (r.semPartidaSalva) {
      // sem o 006 não há partida salva no banco: o jogo continua guardado só neste navegador
      setGrupo(() => g);
      setSair(false); setTela({ t: "pin", depois: "admin" });
      return;
    }
    const erro = erroDasFalhas(r.falhas);
    if (erro) throw erro;
    depoisDeSair();
  }
  /** Sair › Encerrar partida: cada criança escolhida vira "abandonada" (o treino volta), sem partida salva. */
  async function encerrar(ids: string[]) {
    const agoraSair = Date.now();
    const g = pausarTudo(grupoRef.current, agoraSair);
    // cada aba sai do grupo LOGO que a sua sessão está gravada: se algo falhar depois (a próxima criança), o "Voltar ao
    // jogo" não deixa jogar uma sessão já abandonada (a partida salva que sobrar não volta: lerPartida)
    const r = await encerrarAbas({ sessoes: escolherAbas(g, ids), repo, agora: agoraSair,
      aoSair: (id) => setGrupo((x) => tirarAbas(x, [id], Date.now())) });
    const erro = erroDasFalhas(r.falhas);
    if (erro) throw erro;
    depoisDeSair();
  }
  /** Sair › Reiniciar partida: fecha a janela e pede o PIN (o jogo fica pausado e guardado). Só as escolhidas reiniciam. */
  function pedirReinicio(ids: string[]) {
    pedidoReinicio.current = ids;
    setSair(false);
    setGrupo((g) => pausarTudo(g, Date.now()));
    setReinicio("pin");
  }
  function pinDoReinicioOk() {
    faltamReiniciar.current = sessoesParaReiniciar(grupoRef.current).filter((s) => pedidoReinicio.current.includes(s.id)).map((s) => s.id);
    setReinicio("confirmar");
  }
  function cancelarReinicio() {
    faltamReiniciar.current = [];
    setReinicio(null);
    voltarAoJogo();
  }
  /** "Sim, reiniciar": cada criança que reiniciou troca de sessão; se alguma falhou, ela fica como estava e o erro aparece. */
  async function reiniciar() {
    const agoraR = Date.now();
    const g = pausarTudo(grupoRef.current, agoraR);
    const sessoes = g.abas.filter((s) => faltamReiniciar.current.includes(s.id));
    const { trocas, falhas } = await reiniciarSessoes({ sessoes, repo, agora: agoraR, novoId: idNovo, novaSemente: () => sementeNova() });
    setGrupo((x) => trocarNoGrupo(x, trocas));
    faltamReiniciar.current = falhas.map((f) => f.sessao.id);
    if (falhas.length) {
      const nomes = falhas.map((f) => f.sessao.praticante.nome).join(" e ");
      const motivo = (falhas[0].erro as Error)?.message || "erro";
      throw new Error(`a partida de ${nomes} não foi reiniciada (${motivo}).`);
    }
    setReinicio(null);
    voltarAoJogo();
  }
  /**
   * Administração › "Limpar jogo travado deste aparelho": cada criança com partida no grupo deste navegador vira
   * abandonada (o mesmo caminho do Encerrar; a concluída que não foi salva é salva) e a partida salva dela é descartada,
   * por melhor esforço: o que não gravar é avisado, e o jogo é apagado mesmo assim (o treino volta na fila). Depois a
   * chave do jogo sai do navegador (pelo appStorage) e o grupo em memória fica vazio. Histórico e filas não mudam.
   */
  async function limparJogoTravado(): Promise<string> {
    const agoraL = Date.now();
    const g = pausarTudo(grupoRef.current, agoraL);
    let com006 = false;
    try { com006 = await repo.estado006(); } catch { /* sem resposta: o abandono confere de novo e avisa */ }
    const naoGravou: string[] = [];
    for (const s of g.abas) {
      if (s.fase === "fim" && s.salva) continue;
      try {
        if (s.fase === "fim") await repo.salvarSessao(s); else await repo.abandonarSessao(s, agoraL);
      } catch { naoGravou.push(s.praticante.nome); }
      if (com006) { try { await repo.descartarPartida(s.praticante.id); } catch { /* a partida que sobrar não volta: lerPartida */ } }
    }
    const vazio = criarGrupo();
    grupoRef.current = vazio;
    setGrupoEstado(vazio);
    appStorage.removeItem(CHAVE_JOGO);
    return naoGravou.length
      ? `Jogo deste aparelho apagado. Não consegui registrar a partida de ${naoGravou.join(" e ")}; o treino volta na fila.`
      : "Jogo deste aparelho apagado.";
  }
  function adicionarCrianca() {
    setGrupo((g) => pausarTudo(g, Date.now()));
    setTela({ t: "pin", depois: "quem-joga" });
  }
  function voltarAoJogo() {
    setGrupo((g) => retomarAtiva(g, Date.now()));
    setTela({ t: "jogo" });
  }
  /**
   * "Sair" abre a janela com o relógio de TODAS parado: enquanto o Professor decide, ninguém conta tempo ativo. Fechar
   * sem sair ("Voltar ao jogo") retoma a criança da frente, do momento em que a janela fecha (retomarRelogio não
   * conta de novo um relógio que já corre). Quem sai já sai pausada; reiniciar segue pausado até o PIN e o "Tem certeza?".
   */
  function abrirSair() {
    setGrupo((g) => pausarTudo(g, Date.now()));
    setSair(true);
  }
  function fecharSair() {
    setSair(false);
    setGrupo((g) => retomarAtiva(g, Date.now()));
  }

  /** "▶ Começar" na janela: descarta (e registra como abandonada) a partida salva de quem vai começar de novo. */
  async function comecar(escolhas: EscolhaJogo[], opcoes: Opcoes, revelar: boolean) {
    if (travaComecar.current) return;
    travaComecar.current = true;
    setAvisoAdmin("");
    try {
      const p: Pendente = { continuar: [], novas: [], opcoes, revelar };
      for (const e of escolhas) {
        if (grupoRef.current.abas.some((s) => s.praticante.id === e.crianca.id)) continue; // já está jogando
        const linhas = await repo.listarSessoes(e.crianca.id);
        if (e.continuar) {
          // a partida salva já virou sessão registrada (terminou em outro aparelho): não volta, para não contar duas vezes
          if (linhas.some((l) => l.id === e.continuar?.sessao.id)) {
            await repo.descartarPartida(e.crianca.id);
            throw new Error(`A partida salva de ${e.crianca.nome} já tinha terminado. Abra o "Começar o jogo" de novo.`);
          }
          p.continuar.push(e.continuar.sessao);
          continue;
        }
        if (e.descartar) {
          await repo.abandonarSessao(e.descartar.sessao, Date.now());
          await repo.descartarPartida(e.crianca.id);
        }
        const erroMapas = erroDosBiomas(e.treino.biomas, itensLidos(e.treino.itens).length);
        if (erroMapas) throw new Error(`${e.crianca.nome}: ${erroMapas}`);
        p.novas.push({ crianca: e.crianca, treino: e.treino, filaItemId: e.filaItemId, personagem: ultimoPersonagem(linhas, e.crianca.personagem), baus: { lugares: [], posicao: 0 } });
      }
      if (!p.continuar.length && !p.novas.length) throw new Error("Essas crianças já estão jogando.");
      // os baús (M-20261225-02, itens 3.4 e 3.5): cada criança usa a posição dela na lista; se os códigos repetem os
      // de quem já está nesta rodada (abas abertas, partidas que continuam e as novas já montadas), anda só a posição
      // DESTA rodada. A posição gravada só muda quando o treino é concluído.
      if (p.novas.length) {
        const { lugares } = await repo.lugaresDosBaus();
        if (!lugares.length) throw new Error("Cadastre os lugares dos baús na aba Baús.");
        setLugaresBaus(lugares);
        const usados = new Set<string>([...grupoRef.current.abas.flatMap((s) => idsDosBaus(s)), ...p.continuar.flatMap((s) => idsDosBaus(s))]);
        for (const n of p.novas) {
          const baus = dividirMissao(itensLidos(n.treino.itens).length).baus;
          const posicao = posicaoSemRepetir({ posicao: await repo.lerPosicao(n.crianca.id), baus, lugares, usados });
          for (const id of codigosDosBaus(posicao, baus, lugares)) usados.add(id);
          n.baus = { lugares, posicao };
        }
      }
      setJogadores([...p.continuar.map((s) => s.praticante.nome), ...p.novas.map((n) => n.crianca.nome)]);
      // arquivos já baixados nesta visita: segue direto; senão, a carga (que segue sozinha no fim)
      if (biblioteca) seguirDepoisDaCarga(p);
      else { pendenteDaCarga.current = p; setCarga({ estado: "baixando", feitos: 0, total: 0 }); setTela({ t: "carregando", pendente: p }); }
    } catch (erro) {
      setAvisoAdmin((erro as Error).message || "Não deu para começar.");
      setChaveAdmin((k) => k + 1); // fecha a janela e mostra o aviso
    } finally { travaComecar.current = false; }
  }

  // ---- telas antes do jogo
  if (tela.t === "pin") {
    const temJogo = grupo.abas.length > 0;
    return <TelaPinKids onOk={() => setTela({ t: "admin", quemJoga: tela.depois === "quem-joga" })} onCancelar={temJogo ? voltarAoJogo : undefined} rotuloCancelar="Voltar ao jogo" onMenu={onMenu} />;
  }
  if (tela.t === "admin") {
    return (
      <>
        {avisoAdmin && <div className="kj-ad-faixa" role="alert" style={{ position: "fixed", zIndex: 70, left: 0, right: 0, bottom: 0 }} data-kids="aviso-comecar">{avisoAdmin}</div>}
        <AdminKids key={chaveAdmin} repo={repo} vila={vila} jaJogando={grupo.abas.map((s) => s.praticante.id)} abrirQuemJoga={tela.quemJoga && !avisoAdmin}
          onComecar={(e, o, r) => void comecar(e, o, r)} onVoltarAoJogo={grupo.abas.length ? voltarAoJogo : undefined} onLimparJogo={limparJogoTravado} onMenu={onMenu} />
      </>
    );
  }
  if (tela.t === "carregando" && (carga.estado !== "pronto" || !biblioteca)) {
    return <div className="kj-tela" data-kids="carregando"><CarregandoKids carga={carga} jogadores={jogadores} onTentar={() => { setCarga({ estado: "baixando", feitos: 0, total: 0 }); setTentativa((t) => t + 1); }} onMenu={onMenu} /></div>;
  }
  if (!biblioteca) return null;
  if (reinicio === "pin") {
    return <TelaPinKids texto="Digite o PIN do Professor para reiniciar a partida." onOk={pinDoReinicioOk} onCancelar={cancelarReinicio} rotuloCancelar="Voltar ao jogo" onMenu={onMenu} />;
  }

  const tp = tempos(grupo, agora);
  const escolhendo = tela.t === "personagens" ? tela.pendente.novas[tela.indice] ?? null : null;
  return (
    <div className="kj-tela" data-kids="jogo">
      <nav className="kj-abas" aria-label="Crianças jogando no Planeta Terrinha">
        <button type="button" className="kj-menu" data-menu-botao onClick={onMenu}>← Menu</button>
        <div className="kj-lista-abas" role="tablist">
          {grupo.abas.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={!escolhendo && s.id === grupo.ativa} className={`kj-aba${!escolhendo && s.id === grupo.ativa ? " kj-aba-on" : ""}`} data-aba={s.praticante.nome} disabled={Boolean(escolhendo)} onClick={() => trocarAba(s.id)}>
              <MiniPersonagem atlas={atlasDe(s.praticante.personagem)} />
              <span className="kj-aba-nome">{s.praticante.nome}</span>
              <small>{s.fase === "fim" ? "✓" : textoDuracao(tp.porAba[s.id] || 0)}</small>
            </button>
          ))}
        </div>
        {grupo.abas.length > 0 && <span className="kj-total" data-kids="tempo-total">Tempo total: {textoDuracao(tp.total)}</span>}
        {avisoPartida && <small className="kj-aviso-partida" role="status" data-kids="aviso-partida">{avisoPartida}</small>}
        <button type="button" className="kj-adicionar" data-kids="adicionar" onClick={adicionarCrianca} disabled={Boolean(escolhendo)}>+ Adicionar criança</button>
        <button type="button" className="kj-sair" data-kids="sair" onClick={abrirSair} disabled={Boolean(escolhendo)}>Sair</button>
      </nav>
      {sair && (
        <JanelaSair criancas={abasQuePodemSair(grupo).map((s) => ({ id: s.id, nome: s.praticante.nome }))}
          onContinuarDepois={continuarDepois} onEncerrar={encerrar} onCancelar={fecharSair}
          onPedirReinicio={pedirReinicio} onReiniciar={reiniciar} />
      )}
      {reinicio === "confirmar" && (
        <JanelaSair reiniciar porCrianca={faltamReiniciar.current.length < abasQuePodemSair(grupo).length}
          criancas={grupo.abas.filter((s) => faltamReiniciar.current.includes(s.id)).map((s) => ({ id: s.id, nome: s.praticante.nome }))}
          onContinuarDepois={continuarDepois} onEncerrar={encerrar} onCancelar={cancelarReinicio}
          onPedirReinicio={pedirReinicio} onReiniciar={reiniciar} />
      )}
      <section className="kj-palco">
        {escolhendo && tela.t === "personagens" && (
          <TelaPersonagem key={`${tela.indice}-${escolhendo.crianca.id}`} nome={escolhendo.crianca.nome} inicial={escolhendo.personagem} atlasDe={atlasDe}
            numero={tela.indice + 1} total={tela.pendente.novas.length}
            onPronto={(personagem) => {
              const p = { ...tela.pendente, novas: tela.pendente.novas.map((n, i) => (i === tela.indice ? { ...n, personagem } : n)) };
              if (tela.indice + 1 < p.novas.length) setTela({ t: "personagens", pendente: p, indice: tela.indice + 1 });
              else entrarNoJogo(p);
            }} />
        )}
        {!escolhendo && ativa && ativa.fase === "dado" && (
          <TelaDado key={ativa.id} sessao={ativa} onOk={(s) => { musica?.noGesto(); atualizarAtiva(() => s); }} />
        )}
        {!escolhendo && ativa && ativa.fase === "jogo" && (
          <JogoMapa key={ativa.id} sessao={ativa} biblioteca={biblioteca} atlas={atlasDe(ativa.praticante.personagem)} musica={musica} lugares={lugaresBaus} aoAtualizar={atualizarAtiva} />
        )}
        {!escolhendo && ativa && ativa.fase === "fim" && (
          <TelaConclusao key={ativa.id} sessao={ativa} repo={repo} biblioteca={biblioteca} ultima={grupo.abas.length <= 1} aoAtualizar={atualizarAtiva}
            onFechar={() => { setGrupo((g) => fecharAba(g, ativa.id, Date.now())); if (grupoRef.current.abas.length === 0) setTela({ t: "pin", depois: "admin" }); }} />
        )}
        {!escolhendo && !ativa && (
          <div className="kj-cartao kj-centro"><p>Nenhuma criança jogando agora.</p><button type="button" className="primary" onClick={() => setTela({ t: "pin", depois: "admin" })}>Voltar à administração</button></div>
        )}
      </section>
    </div>
  );
}
