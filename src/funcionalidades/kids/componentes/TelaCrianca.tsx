"use client";
// Jogo Kids, tela da criança. Primeira vez: escreve o nome (só nome ou apelido: LGPD) e escolhe o bichinho.
// Já cadastrada: escolhe o nome na lista e o bichinho vem sozinho. Mostra o resumo dela (monstros derrotados,
// baús abertos, figurinhas, horas praticando, somados de todas as sessões).
import { useEffect, useRef, useState } from "react";
import { PERSONAGENS } from "../config/temporada-1.mjs";
import { validarNomePraticante, type RepositorioKids, type Resumo } from "../repositorio-kids.mjs";
import type { Praticante } from "../sessao.mjs";
import { MiniPersonagem } from "./MiniPersonagem";

function horasTexto(h: number) {
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${h.toFixed(1).replace(".", ",")} h`;
}

export function TelaCrianca({ repo, atlasDe, jaJogando, onVoltar, onComecar, novoId }: { repo: RepositorioKids; atlasDe: (id: string) => CanvasImageSource | null; jaJogando: string[]; onVoltar: () => void; onComecar: (p: Praticante) => void; novoId: () => string }) {
  const [lista, setLista] = useState<Praticante[] | null>(null);
  const [erro, setErro] = useState("");
  const [escolhida, setEscolhida] = useState<Praticante | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [nova, setNova] = useState(false);
  const [nome, setNome] = useState("");
  const [personagem, setPersonagem] = useState(PERSONAGENS[0].id);
  const [criando, setCriando] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    let vivo = true;
    repo.listarPraticantes().then((l) => { if (vivo) { setLista(l); if (!l.length) setNova(true); } }, (e: Error) => { if (vivo) { setLista([]); setErro(e.message); } });
    return () => { vivo = false; };
  }, [repo]);

  useEffect(() => {
    if (!escolhida) return;
    let vivo = true;
    repo.resumoDe(escolhida.id).then((r) => { if (vivo) setResumo(r); }, (e: Error) => { if (vivo) setErro(e.message); });
    return () => { vivo = false; };
  }, [escolhida, repo]);

  async function cadastrar() {
    if (trava.current) return;
    let limpo: string;
    try { limpo = validarNomePraticante(nome); } catch (e) { setErro((e as Error).message); return; }
    trava.current = true; setCriando(true); setErro("");
    try {
      const p = await repo.criarPraticante({ id: novoId(), nome: limpo, personagem });
      setLista((l) => [...(l || []), p]);
      setNova(false); setResumo(null); setEscolhida(p);
    } catch (e) { setErro((e as Error).message); }
    finally { trava.current = false; setCriando(false); }
  }

  // trava síncrona (regra 10): o "Sou eu!" abre a aba da criança; um duplo clique não abre duas
  const travaComecar = useRef(false);
  const comecar = () => {
    if (!escolhida || travaComecar.current) return;
    travaComecar.current = true;
    onComecar({ id: escolhida.id, nome: escolhida.nome, personagem: escolhida.personagem });
  };

  if (escolhida) {
    return (
      <div className="kj-cartao kj-centro" data-kids="resumo-crianca">
        <MiniPersonagem atlas={atlasDe(escolhida.personagem)} tamanho={128} />
        <h1>Oi, {escolhida.nome}!</h1>
        {resumo ? (
          <ul className="kj-resumo" data-kids="resumo">
            <li><strong>{resumo.monstrosDerrotados}</strong> monstros derrotados</li>
            <li><strong>{resumo.bausAbertos}</strong> baús abertos</li>
            <li><strong>{resumo.figurinhas}</strong> figurinhas</li>
            <li><strong>{horasTexto(resumo.horas)}</strong> praticando</li>
          </ul>
        ) : !erro && <p>Carregando o resumo…</p>}
        {erro && <p className="kj-erro" role="alert">{erro}</p>}
        <div className="kj-linha">
          <button type="button" className="secondary" onClick={() => { travaComecar.current = false; setEscolhida(null); setResumo(null); }}>Não sou eu</button>
          <button type="button" className="primary" data-kids="sou-eu" onClick={comecar}>Sou eu! Rolar o dado →</button>
        </div>
      </div>
    );
  }

  return (
    <div className="kj-cartao kj-crianca" data-kids="tela-crianca">
      <header className="kj-linha kj-entre"><h1>Quem vai jogar?</h1><button type="button" className="secondary" onClick={onVoltar}>← Treino</button></header>
      {lista === null && <p>Carregando…</p>}
      {lista && lista.length > 0 && !nova && (
        <div className="kj-grade">
          {lista.map((p) => (
            <button key={p.id} type="button" className="kj-escolha" data-crianca={p.nome} disabled={jaJogando.includes(p.id)} onClick={() => { setErro(""); setEscolhida(p); }}>
              <MiniPersonagem atlas={atlasDe(p.personagem)} tamanho={72} />
              <span>{p.nome}</span>
              {jaJogando.includes(p.id) && <small>já está jogando</small>}
            </button>
          ))}
          <button type="button" className="kj-escolha kj-nova" data-kids="sou-novo" onClick={() => setNova(true)}><span className="kj-mais">+</span><span>Sou novo(a)!</span></button>
        </div>
      )}
      {nova && (
        <div className="kj-cadastro" data-kids="cadastro">
          <label className="kj-campo">Seu nome ou apelido
            <input value={nome} maxLength={30} autoFocus onChange={(e) => { setErro(""); setNome(e.target.value); }} data-kids="nome-crianca" />
          </label>
          <p>Escolha seu bichinho:</p>
          <div className="kj-grade" role="radiogroup" aria-label="Bichinho">
            {PERSONAGENS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={personagem === p.id} className={`kj-escolha${personagem === p.id ? " kj-escolha-on" : ""}`} data-personagem={p.id} onClick={() => setPersonagem(p.id)}>
                <MiniPersonagem atlas={atlasDe(p.id)} tamanho={72} />
                <span>{p.nome}</span>
              </button>
            ))}
          </div>
          <div className="kj-linha">
            {lista && lista.length > 0 && <button type="button" className="secondary" onClick={() => setNova(false)}>Já tenho cadastro</button>}
            <button type="button" className="primary" disabled={criando} onClick={cadastrar} data-kids="pronto-cadastro">{criando ? "Guardando…" : "Pronto!"}</button>
          </div>
        </div>
      )}
      {erro && <p className="kj-erro" role="alert">{erro}</p>}
    </div>
  );
}
