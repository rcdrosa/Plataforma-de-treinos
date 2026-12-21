"use client";
// Jogo Kids (Temporada 1): tela cheia dentro do cartão Kids da área logada.
// Fluxo: carregando os arquivos -> tela do Ricardo (PIN) -> criança -> dado -> jogo -> Professor Terra -> conclusão.
// Várias crianças: uma aba para cada; trocar de aba pausa a outra e guarda tudo (sem PIN).
// "+ Adicionar praticante" passa de novo pela tela do Ricardo, pela criança e pelo dado.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { baseDoSite } from "../../../app/rotas.mjs";
import { PERSONAGENS } from "../config/temporada-1.mjs";
import { abaAtiva, adicionarAba, ativarAba, atualizarAba, CHAVE_JOGO, criarGrupo, fecharAba, grupoDoTexto, grupoParaTexto, pausarTudo, retomarAtiva, tempos, type Grupo } from "../abas.mjs";
import { baixarArquivos, criarBiblioteca, fonteLocal, fonteSupabase, type Biblioteca } from "../arquivos-kids.mjs";
import { criarRepositorioKids, remotoKidsLocal, remotoKidsSupabase } from "../repositorio-kids.mjs";
import { criarSessao, textoDuracao, type Opcoes, type Praticante, type Sessao, type Treino } from "../sessao.mjs";
import { sementeNova } from "../missao.mjs";
import { revelarMapaInteiro } from "../motor/motor-mapa.mjs";
import { atlasProvisorio } from "../motor/desenhos.mjs";
import { criarMusica } from "../motor/musica.mjs";
import { CarregandoKids } from "./CarregandoKids";
import { TelaRicardo } from "./TelaRicardo";
import { TelaCrianca } from "./TelaCrianca";
import { TelaDado } from "./TelaDado";
import { JogoMapa } from "./JogoMapa";
import { TelaConclusao } from "./TelaConclusao";
import { MiniPersonagem } from "./MiniPersonagem";
// o estilo (kids.css) é carregado em src/app/layout.tsx, como os outros

type Carga = { estado: "baixando"; feitos: number; total: number } | { estado: "erro"; mensagem: string } | { estado: "pronto" };
type Fluxo = null | { etapa: "ricardo" } | { etapa: "crianca"; treino: Treino; opcoes: Opcoes; revelar: boolean };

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
  if (dono === "sim") return <JogoKidsDestaAba {...props} />;
  return (
    <div className="kj-tela" data-kids={dono === "outra-aba" ? "outra-aba" : "verificando"}>
      <div className="kj-cartao kj-centro">
        {dono === "outra-aba" ? (
          <>
            <h2>O jogo já está aberto em outra aba</h2>
            <p>Use a outra aba do navegador. Esta aqui não grava nada, para não apagar as crianças de lá.</p>
            <p>Se você fechar a outra aba, o jogo abre aqui sozinho.</p>
          </>
        ) : <p>Abrindo o jogo…</p>}
        <button type="button" className="secondary" data-menu-botao onClick={props.onMenu}>← Menu</button>
      </div>
    </div>
  );
}

function JogoKidsDestaAba({ supabase, onMenu }: { supabase: SupabaseClient | null; onMenu: () => void }) {
  const repo = useMemo(() => criarRepositorioKids(supabase ? remotoKidsSupabase(supabase) : remotoKidsLocal(appStorage)), [supabase]);
  const [tentativa, setTentativa] = useState(0);
  const [carga, setCarga] = useState<Carga>({ estado: "baixando", feitos: 0, total: 0 });
  const [biblioteca, setBiblioteca] = useState<Biblioteca | null>(null);
  const [grupo, setGrupoEstado] = useState<Grupo>(criarGrupo);
  const grupoRef = useRef<Grupo>(grupo);
  const [fluxo, setFluxo] = useState<Fluxo>(null);
  const [agora, setAgora] = useState(() => Date.now());
  // atlas de cada bichinho (arte real ou provisória), carregados uma vez quando os arquivos chegam
  const [atlas, setAtlas] = useState<Map<string, CanvasImageSource>>(() => new Map());
  const musica = useMemo(() => (biblioteca ? criarMusica((nome) => biblioteca.bytes(nome)) : null), [biblioteca]);

  // Só grava depois de ler o jogo guardado: antes disso o grupo na memória está vazio, e gravá-lo (relógio de 3 s,
  // "← Menu" durante a carga, carga que falha) apagaria as crianças em andamento.
  const restaurado = useRef(false);
  const guardar = useCallback((g: Grupo) => {
    if (!restaurado.current) return;
    try { appStorage.setItem(CHAVE_JOGO, grupoParaTexto(g, Date.now())); } catch { /* armazenamento cheio: o jogo continua, só não guarda */ }
  }, []);
  const setGrupo = useCallback((mudar: (g: Grupo) => Grupo) => {
    const novo = mudar(grupoRef.current);
    grupoRef.current = novo;
    setGrupoEstado(novo);
    guardar(novo);
  }, [guardar]);

  // 1) baixar os arquivos do jogo (depósito privado com a sessão da equipe, ou a pasta local do .env.local)
  useEffect(() => {
    let vivo = true;
    const fonte = supabase ? fonteSupabase(supabase) : fonteLocal(baseDoSite());
    baixarArquivos(fonte, ({ feitos, total }) => { if (vivo) setCarga({ estado: "baixando", feitos, total }); })
      .then((blobs) => {
        if (!vivo) return;
        setBiblioteca(criarBiblioteca(blobs));
        // abas guardadas (recarregou a página no meio): voltam pausadas, a da frente retoma
        const guardado = grupoDoTexto(appStorage.getItem(CHAVE_JOGO) || "");
        const g = retomarAtiva(guardado, Date.now());
        grupoRef.current = g; setGrupoEstado(g); restaurado.current = true;
        setFluxo(g.abas.length ? null : { etapa: "ricardo" });
        setCarga({ estado: "pronto" });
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
  }, [supabase, tentativa]);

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
  const atualizarAtiva = useMemo(() => (mudar: (s: Sessao) => Sessao) =>
    setGrupo((g) => { const s = g.abas.find((x) => x.id === ativaId); return s ? atualizarAba(g, mudar(s)) : g; }), [ativaId, setGrupo]);

  function trocarAba(id: string) {
    setFluxo(null);
    setGrupo((g) => retomarAtiva(ativarAba(g, id, Date.now()), Date.now()));
  }
  function adicionarPraticante() {
    setGrupo((g) => pausarTudo(g, Date.now()));
    setFluxo({ etapa: "ricardo" });
  }
  function cancelarFluxo() {
    setFluxo(null);
    setGrupo((g) => retomarAtiva(g, Date.now()));
  }
  function comecarSessao(praticante: Praticante) {
    if (!fluxo || fluxo.etapa !== "crianca") return;
    // a mesma criança não ganha duas abas (grupoRef muda na hora, antes de a tela redesenhar)
    if (grupoRef.current.abas.some((s) => s.praticante.id === praticante.id)) return;
    const sessao = criarSessao({ id: idNovo(), praticante, treino: fluxo.treino, opcoes: fluxo.opcoes, semente: sementeNova() });
    if (fluxo.revelar) revelarMapaInteiro(sessao.mapa);
    setGrupo((g) => adicionarAba(pausarTudo(g, Date.now()), sessao, Date.now()));
    setFluxo(null);
  }

  if (carga.estado !== "pronto" || !biblioteca) {
    return <div className="kj-tela" data-kids="carregando"><CarregandoKids carga={carga} onTentar={() => { setCarga({ estado: "baixando", feitos: 0, total: 0 }); setTentativa((t) => t + 1); }} onMenu={onMenu} /></div>;
  }

  const tp = tempos(grupo, agora);
  return (
    <div className="kj-tela" data-kids="jogo">
      <nav className="kj-abas" aria-label="Crianças nesta sessão">
        <button type="button" className="kj-menu" data-menu-botao onClick={onMenu}>← Menu</button>
        <div className="kj-lista-abas" role="tablist">
          {grupo.abas.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={!fluxo && s.id === grupo.ativa} className={`kj-aba${!fluxo && s.id === grupo.ativa ? " kj-aba-on" : ""}`} data-aba={s.praticante.nome} onClick={() => trocarAba(s.id)}>
              <MiniPersonagem atlas={atlasDe(s.praticante.personagem)} />
              <span className="kj-aba-nome">{s.praticante.nome}</span>
              <small>{s.fase === "fim" ? "✓" : textoDuracao(tp.porAba[s.id] || 0)}</small>
            </button>
          ))}
        </div>
        {grupo.abas.length > 0 && <span className="kj-total" data-kids="tempo-total">Tempo total: {textoDuracao(tp.total)}</span>}
        <button type="button" className="kj-adicionar" data-kids="adicionar" onClick={adicionarPraticante} disabled={Boolean(fluxo)}>+ Adicionar praticante</button>
      </nav>
      <section className="kj-palco">
        {fluxo?.etapa === "ricardo" && (
          <TelaRicardo repo={repo} biblioteca={biblioteca} onCancelar={grupo.abas.length ? cancelarFluxo : undefined}
            onConfirmar={(treino, opcoes, revelar) => setFluxo({ etapa: "crianca", treino, opcoes, revelar })} />
        )}
        {fluxo?.etapa === "crianca" && (
          <TelaCrianca repo={repo} atlasDe={atlasDe} jaJogando={grupo.abas.map((s) => s.praticante.id)} onVoltar={() => setFluxo({ etapa: "ricardo" })} onComecar={comecarSessao} novoId={idNovo} />
        )}
        {!fluxo && ativa && ativa.fase === "dado" && (
          <TelaDado key={ativa.id} sessao={ativa} onOk={(s) => { musica?.ligar(); atualizarAtiva(() => s); }} />
        )}
        {!fluxo && ativa && ativa.fase === "jogo" && (
          <JogoMapa key={ativa.id} sessao={ativa} biblioteca={biblioteca} atlas={atlasDe(ativa.praticante.personagem)} musica={musica} aoAtualizar={atualizarAtiva} />
        )}
        {!fluxo && ativa && ativa.fase === "fim" && (
          <TelaConclusao key={ativa.id} sessao={ativa} repo={repo} aoAtualizar={atualizarAtiva} onFechar={() => setGrupo((g) => fecharAba(g, ativa.id, Date.now()))} />
        )}
        {!fluxo && !ativa && (
          <div className="kj-cartao kj-centro"><p>Nenhuma criança jogando agora.</p><button type="button" className="primary" onClick={adicionarPraticante}>+ Adicionar praticante</button></div>
        )}
      </section>
    </div>
  );
}
