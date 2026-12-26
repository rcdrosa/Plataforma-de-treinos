"use client";
// Planeta Terrinha, administração > Exercícios Kids: nome e medida (repetições ou segundos). "Aposentar" tira das
// escolhas do editor de treino, e ele continua nos treinos antigos. Nome repetido (sem contar maiúsculas e espaços) é
// recusado com aviso. A lista principal mostra só os ativos; os aposentados ficam em "Aposentados (N)", com "Voltar a
// usar" e "Excluir de vez" (relato de 23/12/2026 02:29): duas confirmações, recusado se o exercício estiver num treino
// não arquivado (diz quais), e desligado sem a atualização 007 do banco.
// M-20261225-02, item 4.2: o aviso vermelho do «Adicionar» (nome vazio ou repetido) some assim que o professor mexe
// no nome ou na medida (o mesmo do PR 30 no editor de treino); não some com o tempo, e o Adicionar confere de novo.
import { useState } from "react";
import { MEDIDAS, rotuloMedida, treinoUsaExercicio, type Medida } from "../../itens-treino.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import { AvisoGravacao, useGravacao, type DadosAdmin } from "./comum";
import { ConfirmarDuas } from "./ConfirmarDuas";

export function AbaExercicios({ dados, repo, recarregar }: { dados: DadosAdmin; repo: RepositorioKids; recarregar: () => void }) {
  const [nome, setNome] = useState("");
  const [medida, setMedida] = useState<Medida>("repeticoes");
  const novo = useGravacao();
  const { limparErro } = novo;
  const muda = useGravacao();
  const exclui = useGravacao();
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null);
  // os treinos ativos que usam o exercício, também DENTRO dos blocos (pelo id ou pelo nome)
  const treinosDe = (id: string, nomeEx: string) => dados.treinos.filter((t) => !t.arquivado && treinoUsaExercicio(t.itens, { id, nome: nomeEx })).map((t) => t.nome);
  const usos = (id: string, nomeEx: string) => treinosDe(id, nomeEx).length;

  async function adicionar() {
    const ok = await novo.rodar(() => repo.criarExercicio({ id: globalThis.crypto.randomUUID(), nome, medida }), `Salvo: ${nome.trim()}`);
    if (ok) { setNome(""); recarregar(); }
  }
  async function trocar(id: string, aposentar: boolean) {
    const ok = await muda.rodar(() => (aposentar ? repo.aposentarExercicio(id) : repo.reativarExercicio(id)), aposentar ? "Aposentado: saiu das escolhas e continua nos treinos antigos." : "Voltou para as escolhas.");
    if (ok) recarregar();
  }
  function pedirExclusao(id: string, nomeEx: string) {
    const em = treinosDe(id, nomeEx);
    if (em.length) { exclui.avisar(`Não dá para excluir de vez: ${nomeEx} está ${em.length === 1 ? "no treino" : "nos treinos"} ${em.join(", ")}. Exclua ${em.length === 1 ? "esse treino" : "esses treinos"} ou tire o exercício ${em.length === 1 ? "dele" : "deles"} antes.`); return; }
    setExcluindo({ id, nome: nomeEx });
  }
  async function excluirDeVez(id: string, nomeEx: string) {
    const ok = await exclui.rodar(() => repo.excluirExercicio(id), `Excluído de vez: ${nomeEx}. Os treinos antigos e o histórico guardam o nome e a medida.`);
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
  const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR");
  const ordenados = dados.exercicios.filter((e) => !e.aposentado).sort(porNome);
  const aposentados = dados.exercicios.filter((e) => e.aposentado).sort(porNome);
  return (
    <div data-kids="aba-exercicios">
      <div className="kj-ad-tit"><div><h2>Exercícios Kids</h2><p>Biblioteca própria do Kids, separada da plataforma de treinos dos adultos.</p></div></div>
      <div className="kj-ad-card">
        {!ordenados.length && <div className="kj-ad-vazio">{aposentados.length ? "Nenhum exercício ativo." : "Nenhum exercício ainda."}</div>}
        {ordenados.map((e) => {
          const n = usos(e.id, e.nome);
          return (
            <div key={e.id} className="kj-ad-linha" data-kids="linha-exercicio" data-exercicio={e.nome} data-aposentado="nao">
              <b style={{ flex: 1 }}>{e.nome}</b>
              <span className={`kj-ad-tag ${e.medida === "repeticoes" ? "kj-ad-ok" : "kj-ad-am"}`}>{rotuloMedida(e.medida)}</span>
              <span className="kj-ad-sub" style={{ width: 120, textAlign: "right" }}>em {n} treino{n === 1 ? "" : "s"}</span>
              <button type="button" className="kj-ad-btn kj-ad-peq" disabled={muda.ocupado} data-kids="aposentar" onClick={() => void trocar(e.id, true)}>Aposentar</button>
            </div>
          );
        })}
        <AvisoGravacao g={muda.g} onde="aposentar" />
        <form className="kj-ad-acoes" onSubmit={(ev) => { ev.preventDefault(); void adicionar(); }}>
          <input value={nome} maxLength={40} onChange={(ev) => { limparErro(); setNome(ev.target.value); }} placeholder="Nome do exercício" aria-label="Nome do exercício" style={{ flex: 1, minWidth: 0 }} data-kids="nome-exercicio" />
          <select value={medida} onChange={(ev) => { limparErro(); setMedida(ev.target.value as Medida); }} aria-label="Como se mede" data-kids="medida-exercicio">
            {MEDIDAS.map((m) => <option key={m} value={m}>{rotuloMedida(m)}</option>)}
          </select>
          <button type="submit" className="kj-ad-btn kj-ad-pri kj-ad-peq" disabled={novo.ocupado} data-kids="adicionar-exercicio">Adicionar</button>
        </form>
        <AvisoGravacao g={novo.g} onde="exercicio" />
        <p className="kj-ad-dica">Exercício que já está num treino não sai da biblioteca: aposente para tirar das escolhas.</p>
      </div>
      {aposentados.length > 0 && (
        <div className="kj-ad-card" data-kids="aposentados" style={{ marginTop: 20 }}>
          <h3>🗄️ Aposentados ({aposentados.length})</h3>
          {aposentados.map((e) => {
            const n = usos(e.id, e.nome);
            return (
              <div key={e.id} className="kj-ad-linha" data-kids="linha-exercicio" data-exercicio={e.nome} data-aposentado="sim">
                <b style={{ flex: 1, opacity: 0.7 }}>{e.nome}</b>
                <span className={`kj-ad-tag ${e.medida === "repeticoes" ? "kj-ad-ok" : "kj-ad-am"}`}>{rotuloMedida(e.medida)}</span>
                <span className="kj-ad-sub" style={{ width: 120, textAlign: "right" }}>em {n} treino{n === 1 ? "" : "s"}</span>
                <button type="button" className="kj-ad-btn kj-ad-peq" disabled={muda.ocupado} data-kids="reativar" onClick={() => void trocar(e.id, false)}>Voltar a usar</button>
                <button type="button" className="kj-ad-btn kj-ad-peq" disabled={exclui.ocupado || !dados.com007} title={dados.com007 ? undefined : "Precisa da atualização 007 do banco"} data-kids="excluir-exercicio" onClick={() => pedirExclusao(e.id, e.nome)}>Excluir de vez</button>
              </div>
            );
          })}
          <AvisoGravacao g={exclui.g} onde="excluir-exercicio" />
          {!dados.com007 && <p className="kj-ad-dica" data-kids="excluir-exercicio-sem-007">O botão Excluir de vez liga depois da atualização 007 do banco.</p>}
        </div>
      )}
      {excluindo && (
        <ConfirmarDuas titulo="Excluir exercício de vez" onCancelar={() => setExcluindo(null)}
          onConfirmar={() => { const e = excluindo; setExcluindo(null); void excluirDeVez(e.id, e.nome); }}
          passos={[
            { texto: `Excluir de vez o exercício ${excluindo.nome}? Não dá para desfazer`, sim: "Sim, continuar" },
            { texto: "Tem certeza? Os treinos antigos e o histórico guardam o nome e a medida", sim: "Sim, excluir de vez" },
          ]} />
      )}
    </div>
  );
}
