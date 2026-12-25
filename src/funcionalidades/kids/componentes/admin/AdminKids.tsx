"use client";
// Planeta Terrinha: a administração do Professor (depois do PIN). Quatro abas (Início, Crianças, Treinos Kids,
// Exercícios Kids) e o "▶ Começar o jogo" verde, grande, sempre no alto à direita. Não precisa dos arquivos do jogo:
// só a foto da Vila para a prévia da névoa, que chega sozinha (e, sem ela, a prévia mostra um fundo liso).
// Sem a atualização 006 do banco: a faixa amarela no alto, e o que é novo (fila, exercícios, editar treinos) desligado.
// Com o 006 e sem o 007: outra faixa amarela, e arquivar criança e "Excluir de vez" desligados.
// M-20261225-02: a aba Baús (os lugares do mundo real dos baús, só da equipe). Sem o 009: faixa amarela, os treinos
// com os 4 mapas e os baús com a lista de demonstração. Lista vazia: "▶ Começar o jogo" desligado, com o aviso.
import { useRef, useState } from "react";
import { VELOCIDADE } from "../../config/temporada-1.mjs";
import { avisos } from "../../fila.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import type { Opcoes } from "../../sessao.mjs";
import { AbaCriancas } from "./AbaCriancas";
import { AbaExercicios } from "./AbaExercicios";
import { AbaInicio } from "./AbaInicio";
import { AbaTreinos } from "./AbaTreinos";
import { AbaBaus } from "./AbaBaus";
import { FaixaFalta006, FaixaFalta007, FaixaFalta009, useDadosAdmin } from "./comum";
import { JanelaQuemJoga, type EscolhaJogo } from "./JanelaQuemJoga";

type Aba = "inicio" | "criancas" | "treinos" | "exercicios" | "baus";
const ABAS: Array<[Aba, string]> = [["inicio", "Início"], ["criancas", "Crianças"], ["treinos", "Treinos Kids"], ["exercicios", "Exercícios Kids"], ["baus", "Baús"]];
export const MENSAGEM_SEM_LUGARES = "Cadastre os lugares dos baús na aba Baús.";

/**
 * Rodapé: "Limpar jogo travado deste aparelho" (pede confirmação). Apaga só o jogo em andamento DESTE navegador; cada
 * criança que estava jogando vira "abandonada" (o treino volta na fila). Devolve a mensagem do resultado.
 */
function LimparJogoTravado({ onLimpar, depois }: { onLimpar: () => Promise<string>; depois: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, setEstado] = useState<"parado" | "limpando" | "feito">("parado");
  const [mensagem, setMensagem] = useState("");
  const trava = useRef(false);
  async function limpar() {
    if (trava.current) return;
    trava.current = true;
    setEstado("limpando");
    try { setMensagem(await onLimpar()); }
    catch (e) { setMensagem(`Não deu para limpar: ${(e as Error).message || "erro"}`); }
    finally { trava.current = false; setEstado("feito"); setConfirmando(false); depois(); }
  }
  return (
    <footer className="kj-ad-main" data-kids="rodape-admin" style={{ paddingTop: 0 }}>
      {!confirmando ? (
        <button type="button" className="kj-ad-btn kj-ad-peq" data-kids="limpar-jogo" onClick={() => { setMensagem(""); setConfirmando(true); }}>Limpar jogo travado deste aparelho</button>
      ) : (
        <div className="kj-ad-card" data-kids="confirmar-limpar">
          <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Isso apaga só a partida em andamento DESTE aparelho; o histórico e as filas não mudam</p>
          <div className="kj-ad-acoes">
            <button type="button" className="kj-ad-btn kj-ad-pri" disabled={estado === "limpando"} data-kids="sim-limpar" onClick={() => void limpar()}>Sim, limpar</button>
            <button type="button" className="kj-ad-btn" disabled={estado === "limpando"} onClick={() => setConfirmando(false)}>Não</button>
          </div>
        </div>
      )}
      {mensagem && <p className="kj-ad-gravacao" role="status" data-kids="resultado-limpar">{mensagem}</p>}
    </footer>
  );
}

export function AdminKids({ repo, vila, jaJogando, abrirQuemJoga, onComecar, onVoltarAoJogo, onLimparJogo, onMenu }: {
  repo: RepositorioKids; vila: HTMLImageElement | null; jaJogando: string[]; abrirQuemJoga: boolean;
  onComecar: (escolhas: EscolhaJogo[], opcoes: Opcoes, revelar: boolean) => void; onVoltarAoJogo?: () => void; onMenu: () => void;
  onLimparJogo?: () => Promise<string>;
}) {
  const { dados, erro, recarregar } = useDadosAdmin(repo);
  const [aba, setAba] = useState<Aba>("inicio");
  const [crianca, setCrianca] = useState<string | null>(null);
  const [focarNome, setFocarNome] = useState(false);
  const [novoTreino, setNovoTreino] = useState(0);
  const [quemJoga, setQuemJoga] = useState(abrirQuemJoga);
  const [modoTeste, setModoTeste] = useState(false);
  const [velocidade, setVelocidade] = useState(VELOCIDADE.padrao);
  const [revelar, setRevelar] = useState(false);

  const nAvisos = dados?.com006 ? avisos(dados.criancas, dados.filas, dados.sessoes).length : 0;
  const abrirCrianca = (id: string | null, focar = false) => { setAba("criancas"); if (id) setCrianca(id); setFocarNome(focar); };

  return (
    <div className="kj-tela kj-admin" data-kids="admin" data-com006={dados ? (dados.com006 ? "sim" : "nao") : ""}>
      {dados && !dados.com006 && <FaixaFalta006 />}
      {dados && dados.com006 && !dados.com007 && <FaixaFalta007 />}
      {dados && dados.com007 && !dados.com009 && <FaixaFalta009 />}
      <header className="kj-ad-topo">
        <div className="kj-ad-logo"><div className="kj-ad-bola" aria-hidden="true">🪐</div><div><h1>Planeta Terrinha</h1><small>Administração · Professor Ricardo</small></div></div>
        <nav className="kj-ad-nav" role="tablist" aria-label="Administração do Planeta Terrinha">
          {ABAS.map(([id, rotulo]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} data-aba-admin={id} onClick={() => { setFocarNome(false); setAba(id); }}>
              {rotulo}{id === "inicio" && nAvisos > 0 && <span className="kj-ad-ct" data-kids="contagem-avisos">{nAvisos}</span>}
            </button>
          ))}
        </nav>
        <div className="kj-ad-dir">
          <button type="button" className="kj-ad-btn" data-menu-botao onClick={onMenu}>← Menu</button>
          {onVoltarAoJogo && <button type="button" className="kj-ad-btn" data-kids="voltar-ao-jogo" onClick={onVoltarAoJogo}>Voltar ao jogo</button>}
          <button type="button" className="kj-ad-btn kj-ad-jogo" data-kids="comecar-jogo" disabled={!dados || !dados.lugares.length} title={dados && !dados.lugares.length ? MENSAGEM_SEM_LUGARES : undefined} onClick={() => setQuemJoga(true)}>▶ Começar o jogo</button>
        </div>
      </header>
      <main className="kj-ad-main">
        {erro && <p className="kj-ad-aviso kj-ad-aviso-vermelho" role="alert">Não consegui ler os dados do Planeta Terrinha: {erro} <button type="button" className="kj-ad-btn kj-ad-peq" onClick={recarregar}>Tentar de novo</button></p>}
        {!dados && !erro && <p className="kj-ad-vazio" data-kids="admin-carregando">Carregando…</p>}
        {dados && !dados.lugares.length && <p className="kj-ad-aviso kj-ad-aviso-ambar" role="status" data-kids="sem-lugares">{MENSAGEM_SEM_LUGARES}</p>}
        {dados && aba === "inicio" && <AbaInicio dados={dados} onAbrirCrianca={(id) => abrirCrianca(id)} onNovaCrianca={() => abrirCrianca(null, true)} onNovoTreino={() => { setAba("treinos"); setNovoTreino((n) => n + 1); }} />}
        {dados && aba === "criancas" && <AbaCriancas dados={dados} repo={repo} escolhida={crianca} onEscolher={setCrianca} focarNome={focarNome} recarregar={recarregar} jaJogando={jaJogando} />}
        {dados && aba === "treinos" && <AbaTreinos key={novoTreino} dados={dados} repo={repo} vila={vila} novo={novoTreino} recarregar={recarregar} />}
        {dados && aba === "exercicios" && <AbaExercicios dados={dados} repo={repo} recarregar={recarregar} />}
        {dados && aba === "baus" && <AbaBaus dados={dados} repo={repo} recarregar={recarregar} />}
        {dados && (
          <section className="kj-ad-card kj-ad-teste" data-kids="area-teste">
            <label><input type="checkbox" checked={modoTeste} onChange={(e) => setModoTeste(e.target.checked)} data-kids="modo-teste" /> <b>Modo teste</b> (só para conferir o jogo; desligado normalmente)</label>
            {modoTeste && (
              <>
                <label>Velocidade do personagem: {velocidade}
                  <input type="range" min={VELOCIDADE.padrao} max={VELOCIDADE.maxTeste} step={10} value={velocidade} onChange={(e) => setVelocidade(Number(e.target.value))} data-kids="velocidade" />
                </label>
                <label><input type="checkbox" checked={revelar} onChange={(e) => setRevelar(e.target.checked)} data-kids="revelar" /> Revelar o mapa inteiro</label>
              </>
            )}
          </section>
        )}
      </main>
      {onLimparJogo && <LimparJogoTravado onLimpar={onLimparJogo} depois={recarregar} />}
      {quemJoga && dados && (
        <JanelaQuemJoga dados={dados} repo={repo} jaJogando={jaJogando} onCancelar={() => setQuemJoga(false)}
          onComecar={(e) => onComecar(e, { velocidade: modoTeste ? velocidade : VELOCIDADE.padrao, modoTeste }, modoTeste && revelar)} />
      )}
    </div>
  );
}
