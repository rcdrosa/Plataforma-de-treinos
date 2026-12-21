"use client";
// Jogo Kids: conclusão (depois de falar com o Professor Terrinha). 100% do treino, baús abertos, monstros derrotados
// x de y, figurinha e o TEMPO TOTAL (do OK do dado até falar com ele). A sessão é gravada no histórico da criança
// uma vez só: trava síncrona aqui (useRef) e trava por id no repositório; o banco ignora id repetido. Depois de
// gravada, a partida salva da criança é descartada.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RepositorioKids } from "../repositorio-kids.mjs";
import { resumoConclusao, textoDuracao, type Sessao } from "../sessao.mjs";

export function TelaConclusao({ sessao, repo, aoAtualizar, onFechar }: { sessao: Sessao; repo: RepositorioKids; aoAtualizar: (mudar: (s: Sessao) => Sessao) => void; onFechar: () => void }) {
  const r = resumoConclusao(sessao);
  const [estado, setEstado] = useState<"salvando" | "salvo" | "erro">(sessao.salva ? "salvo" : "salvando");
  const [erro, setErro] = useState("");
  const trava = useRef(false);

  const salvar = useCallback(() => {
    if (trava.current || sessao.salva) return;
    trava.current = true;
    setEstado("salvando"); setErro("");
    repo.salvarSessao(sessao).then(
      () => {
        setEstado("salvo"); aoAtualizar((s) => (s.id === sessao.id ? { ...s, salva: true } : s));
        // concluída: a partida salva desta criança não serve mais (se falhar, "Quem vai jogar agora?" percebe que a
        // sessão já foi registrada e a descarta lá)
        void repo.estado006().then((com006) => (com006 ? repo.descartarPartida(sessao.praticante.id) : undefined)).catch(() => {});
      },
      (e: Error) => { setEstado("erro"); setErro(e.message); trava.current = false; },
    );
  }, [repo, sessao, aoAtualizar]);

  // grava sozinha ao abrir a tela (a trava impede a segunda vez)
  useEffect(() => { const id = window.setTimeout(salvar, 0); return () => window.clearTimeout(id); }, [salvar]);

  return (
    <div className="kj-cartao kj-centro kj-conclusao" data-kids="conclusao">
      <h1>Missão cumprida, {sessao.praticante.nome}! 🎉</h1>
      <p className="kj-professor">O Professor Terrinha diz: <em>“Muito bem! Você fez o treino inteiro.”</em></p>
      <ul className="kj-resumo">
        <li><strong data-kids="porcentagem">{r.porcentagemTreino}%</strong> do treino</li>
        <li><strong data-kids="baus-abertos">{r.bausAbertos} de {r.bausTotal}</strong> baús abertos</li>
        <li><strong data-kids="monstros-derrotados">{r.monstrosDerrotados} de {r.monstrosTotal}</strong> monstros derrotados</li>
        <li><strong>{r.figurinha ? "1" : "0"}</strong> figurinha ⭐</li>
        <li><strong data-kids="tempo-total-sessao">{textoDuracao(r.tempoTotalMs)}</strong> de jogo</li>
      </ul>
      <p className={`kj-salvo kj-salvo-${estado}`} role="status" data-kids="estado-salvo" data-estado={estado}>
        {estado === "salvando" && "Guardando no histórico…"}
        {estado === "salvo" && "Guardado no histórico ✓"}
        {estado === "erro" && `Não guardou: ${erro}`}
      </p>
      <div className="kj-linha">
        {estado === "erro" && <button type="button" className="primary" data-kids="tentar-salvar" onClick={salvar}>Tentar de novo</button>}
        {estado === "salvo" && <button type="button" className="secondary" data-kids="fechar-aba" onClick={onFechar}>Fechar esta aba</button>}
      </div>
    </div>
  );
}
