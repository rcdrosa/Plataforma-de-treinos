"use client";
// Área logada: depois do login da equipe, mostra 3 cartões (Treinos, Educacional, Kids).
// - Só existe com a nuvem configurada (login do Supabase vem antes, no CloudGate): sem login nada daqui aparece.
// - Endereços de dentro do app (/aluno/…, /treinador/…, ?perfil=…) abrem direto em Treinos, como sempre.
// - "← Menu" (em todas as telas de Treinos, em Educacional e Kids) volta ao menu SEM PIN (D1; antes pedia o PIN do
//   administrador). Dado não salvo continua protegido pelo aviso do navegador ao sair da página (beforeunload).
import { useEffect, useState, type ReactNode } from "react";
import { getSupabase } from "../../nuvem/cliente-supabase";
import { baseDoSite } from "../../../app/rotas.mjs";
import { enderecoDaRaiz, gravarModulo, irAoMenu, lerModulo } from "../modulo-ativo.mjs";

type Modulo = "treinos" | "educacional" | null;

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

  // lê o endereço e a sessão só no navegador (a página é gerada estática); por isso o estado nasce vazio e é preenchido aqui
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const raiz = enderecoDaRaiz(window.location.pathname, window.location.search, baseDoSite());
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
    irAoMenu({ sessionStorage: window.sessionStorage, location: window.location, base: baseDoSite() });
  }
  const botaoMenu = <button type="button" className="secondary al-voltar" data-menu-botao onClick={voltarAoMenu}>← Menu</button>;

  // D1: o "← Menu" aparece em todas as telas de Treinos (antes só quando o endereço era a raiz)
  if (modulo === "treinos") return <>{children}{botaoMenu}</>;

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
      </main>
    );
  }

  return (
    <main className="al-pagina">
      <header className="al-topo"><div><strong>Academia Terra</strong><small>Área logada</small></div></header>
      <section className="al-conteudo">
        <h1>O que você quer abrir hoje?</h1>
        <p>Escolha um módulo. Para trocar de módulo depois, use o botão ← Menu.</p>
        <div className="al-cards">
          <Cartao icone="🏋️" titulo="Treinos" texto="Plataforma de treinos: alunos, treinos, histórico e acompanhamento." destaque onAbrir={() => abrir("treinos")} />
          <Cartao icone="📖" titulo="Educacional" texto="Animações e materiais para entender o treino, a alimentação e a saúde." selo="Em preparação" onAbrir={() => abrir("educacional")} />
          <Cartao icone="🎈" titulo="Kids" texto="Espaço para as crianças. Ainda estamos definindo como vai ser." selo="Em breve" desativado />
        </div>
      </section>
    </main>
  );
}
