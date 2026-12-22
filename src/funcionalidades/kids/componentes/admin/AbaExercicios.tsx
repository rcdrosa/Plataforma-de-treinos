"use client";
// Planeta Terrinha, administração > Exercícios Kids: nome e medida (repetições ou segundos). Ninguém apaga um
// exercício: "Aposentar" tira das escolhas do editor de treino, e ele continua nos treinos antigos. Nome repetido
// (sem contar maiúsculas e espaços) é recusado com aviso.
import { useState } from "react";
import { chaveDoNome, MEDIDAS, rotuloMedida, type Medida } from "../../itens-treino.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import { AvisoGravacao, useGravacao, type DadosAdmin } from "./comum";

export function AbaExercicios({ dados, repo, recarregar }: { dados: DadosAdmin; repo: RepositorioKids; recarregar: () => void }) {
  const [nome, setNome] = useState("");
  const [medida, setMedida] = useState<Medida>("repeticoes");
  const novo = useGravacao();
  const muda = useGravacao();
  const usos = (id: string, nomeEx: string) => dados.treinos.filter((t) => !t.arquivado && t.itens.some((i) => i.exercicio_id === id || chaveDoNome(i.nome) === chaveDoNome(nomeEx))).length;

  async function adicionar() {
    const ok = await novo.rodar(() => repo.criarExercicio({ id: globalThis.crypto.randomUUID(), nome, medida }), `Salvo: ${nome.trim()}`);
    if (ok) { setNome(""); recarregar(); }
  }
  async function trocar(id: string, aposentar: boolean) {
    const ok = await muda.rodar(() => (aposentar ? repo.aposentarExercicio(id) : repo.reativarExercicio(id)), aposentar ? "Aposentado: saiu das escolhas e continua nos treinos antigos." : "Voltou para as escolhas.");
    if (ok) recarregar();
  }

  if (!dados.com006) {
    return (
      <div data-kids="aba-exercicios">
        <div className="kj-ad-tit"><div><h2>Exercícios Kids</h2><p>Biblioteca própria do Kids, separada da plataforma de treinos dos adultos.</p></div></div>
        <div className="kj-ad-card kj-ad-vazio">A biblioteca de exercícios fica disponível depois da atualização 006 do banco.</div>
      </div>
    );
  }
  const ordenados = dados.exercicios.slice().sort((a, b) => Number(a.aposentado) - Number(b.aposentado) || a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <div data-kids="aba-exercicios">
      <div className="kj-ad-tit"><div><h2>Exercícios Kids</h2><p>Biblioteca própria do Kids, separada da plataforma de treinos dos adultos.</p></div></div>
      <div className="kj-ad-card">
        {!ordenados.length && <div className="kj-ad-vazio">Nenhum exercício ainda.</div>}
        {ordenados.map((e) => {
          const n = usos(e.id, e.nome);
          return (
            <div key={e.id} className="kj-ad-linha" data-kids="linha-exercicio" data-exercicio={e.nome} data-aposentado={e.aposentado ? "sim" : "nao"} style={e.aposentado ? { opacity: 0.6 } : undefined}>
              <b style={{ flex: 1 }}>{e.nome}{e.aposentado && " (aposentado)"}</b>
              <span className={`kj-ad-tag ${e.medida === "repeticoes" ? "kj-ad-ok" : "kj-ad-am"}`}>{rotuloMedida(e.medida)}</span>
              <span className="kj-ad-sub" style={{ width: 120, textAlign: "right" }}>em {n} treino{n === 1 ? "" : "s"}</span>
              <button type="button" className="kj-ad-btn kj-ad-peq" disabled={muda.ocupado} data-kids={e.aposentado ? "reativar" : "aposentar"} onClick={() => void trocar(e.id, !e.aposentado)}>{e.aposentado ? "Voltar a usar" : "Aposentar"}</button>
            </div>
          );
        })}
        <AvisoGravacao g={muda.g} onde="aposentar" />
        <form className="kj-ad-acoes" onSubmit={(ev) => { ev.preventDefault(); void adicionar(); }}>
          <input value={nome} maxLength={40} onChange={(ev) => setNome(ev.target.value)} placeholder="Nome do exercício" aria-label="Nome do exercício" style={{ flex: 1, minWidth: 0 }} data-kids="nome-exercicio" />
          <select value={medida} onChange={(ev) => setMedida(ev.target.value as Medida)} aria-label="Como se mede" data-kids="medida-exercicio">
            {MEDIDAS.map((m) => <option key={m} value={m}>{rotuloMedida(m)}</option>)}
          </select>
          <button type="submit" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={novo.ocupado} data-kids="adicionar-exercicio">Adicionar</button>
        </form>
        <AvisoGravacao g={novo.g} onde="exercicio" />
        <p className="kj-ad-dica">Exercício que já está num treino não sai da biblioteca: aposente para tirar das escolhas.</p>
      </div>
    </div>
  );
}
