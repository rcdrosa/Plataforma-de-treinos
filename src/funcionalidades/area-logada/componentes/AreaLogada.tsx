"use client";
// Área logada: depois do login da equipe, mostra 3 cartões (Treinos, Educacional, Kids).
// - Só existe com a nuvem configurada (login do Supabase vem antes, no CloudGate): sem login nada daqui aparece.
// - Endereços de dentro do app (/aluno/…, /treinador/…, ?perfil=…) abrem direto em Treinos, como sempre.
// - "← Menu" (em Treinos, só na escolha de perfil; em Educacional e Kids) pede o PIN do administrador.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "../../nuvem/cliente-supabase";
import { baseDoSite } from "../../../app/rotas.mjs";
import { guildMasterProfile } from "../../alunos/perfis-selecao.mjs";
import { isPerfilPinValid } from "../../alunos/pin-perfil.mjs";
import { assistidoRegistroFailure, clearAssistidoAttempts, readAssistidoAttemptState } from "../../alunos/acesso-assistido-perfil.mjs";
import { clearAccessSession } from "../../treinadores/perfis-treinador.mjs";
import { enderecoDaRaiz, gravarModulo, lerModulo, limparModulo } from "../modulo-ativo.mjs";

type Modulo = "treinos" | "educacional" | null;

function PinMenu({ onCancel, onOk }: { onCancel: () => void; onOk: () => void }) {
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  function tentar(valor: string) {
    const limpo = valor.replace(/\D/g, "").slice(0, 4);
    setPin(limpo); setErro("");
    if (limpo.length !== 4) return;
    if (readAssistidoAttemptState(window.sessionStorage).blocked) { setPin(""); setErro("Muitas tentativas. Aguarde alguns instantes."); return; }
    if (isPerfilPinValid(limpo, guildMasterProfile.pin)) { clearAssistidoAttempts(window.sessionStorage); onOk(); return; }
    const falha = assistidoRegistroFailure(window.sessionStorage);
    setPin(""); setErro(falha.blocked ? "Muitas tentativas. Aguarde alguns instantes." : "PIN incorreto.");
  }
  return (
    <div className="modal-backdrop al-pin-backdrop" role="dialog" aria-modal="true" aria-labelledby="al-pin-titulo" onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}>
      <div className="al-pin">
        <h3 id="al-pin-titulo">PIN do administrador</h3>
        <p>Para voltar ao menu dos módulos.</p>
        <input ref={ref} className="al-pin-campo" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} aria-label="PIN do administrador" onChange={(e) => tentar(e.target.value)} />
        {erro && <p className="field-error" role="alert">{erro}</p>}
        <button type="button" className="secondary" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}

function Cartao({ icone, titulo, texto, selo, onAbrir, desativado, destaque }: { icone: string; titulo: string; texto: string; selo?: string; onAbrir?: () => void; desativado?: boolean; destaque?: boolean }) {
  return (
    <section className={`al-card${destaque ? " al-card-on" : ""}${desativado ? " al-card-off" : ""}`} data-modulo={titulo.toLowerCase()}>
      <div className="al-ico" aria-hidden="true">{icone}</div>
      <h2>{titulo}</h2>
      <p>{texto}</p>
      {selo && <span className="al-selo">{selo}</span>}
      <button type="button" className={destaque ? "primary" : "secondary"} disabled={desativado} onClick={onAbrir}>{desativado ? "Em breve" : `Abrir ${titulo}`}</button>
    </section>
  );
}

export function AreaLogada({ children }: { children: ReactNode }) {
  const supabase = getSupabase();
  const [pronto, setPronto] = useState(false);
  const [modulo, setModulo] = useState<Modulo>(null);
  const [naRaiz, setNaRaiz] = useState(true);
  const [pedindoPin, setPedindoPin] = useState(false);

  // lê o endereço e a sessão só no navegador (a página é gerada estática); por isso o estado nasce vazio e é preenchido aqui
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const raiz = enderecoDaRaiz(window.location.pathname, window.location.search, baseDoSite());
    setNaRaiz(raiz);
    // endereço de dentro do app: entra direto em Treinos
    const guardado = lerModulo(window.sessionStorage) as Modulo;
    setModulo(raiz ? guardado : "treinos");
    setPronto(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!supabase) return <>{children}</>;
  if (!pronto) return null;

  function abrir(m: "treinos" | "educacional") { gravarModulo(window.sessionStorage, m); setModulo(m); }
  function voltarAoMenu() {
    limparModulo(window.sessionStorage);
    clearAccessSession(window.sessionStorage);
    window.location.assign(baseDoSite() + "/");
  }
  const botaoMenu = <button type="button" className="secondary al-voltar" data-menu-botao onClick={() => setPedindoPin(true)}>← Menu</button>;
  const dialogo = pedindoPin && <PinMenu onCancel={() => setPedindoPin(false)} onOk={voltarAoMenu} />;

  if (modulo === "treinos") return <>{children}{naRaiz && botaoMenu}{dialogo}</>;

  if (modulo === "educacional") {
    return (
      <main className="al-pagina">
        <header className="al-topo"><div><strong>Educacional</strong><small>Academia Terra</small></div>{botaoMenu}</header>
        <section className="al-conteudo">
          <h1>Educacional</h1>
          <p>Animações e materiais para entender o treino, a alimentação e a saúde. Os conteúdos entram aqui por tema.</p>
          <div className="al-temas">
            {["Alimentação", "Idosos", "Crianças"].map((tema) => <div key={tema} className="al-tema"><h3>{tema}</h3><p>Em preparação</p></div>)}
          </div>
        </section>
        {dialogo}
      </main>
    );
  }

  return (
    <main className="al-pagina">
      <header className="al-topo"><div><strong>Academia Terra</strong><small>Área logada</small></div></header>
      <section className="al-conteudo">
        <h1>O que você quer abrir hoje?</h1>
        <p>Escolha um módulo. Para trocar de módulo depois, é preciso o PIN do administrador.</p>
        <div className="al-cards">
          <Cartao icone="🏋️" titulo="Treinos" texto="Plataforma de treinos: alunos, treinos, histórico e acompanhamento." destaque onAbrir={() => abrir("treinos")} />
          <Cartao icone="📖" titulo="Educacional" texto="Animações e materiais para entender o treino, a alimentação e a saúde." selo="Em preparação" onAbrir={() => abrir("educacional")} />
          <Cartao icone="🎈" titulo="Kids" texto="Espaço para as crianças. Ainda estamos definindo como vai ser." selo="Em breve" desativado />
        </div>
      </section>
    </main>
  );
}
