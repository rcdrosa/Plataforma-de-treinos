"use client";
// F1 (segundo lote regras-ricardo-lgpd): dados antigos guardados pelo NOME que não puderam ser ligados a um aluno
// (pendentesPorNome). Só para o professor administrador, dentro da Segurança dos dados. Sem pendentes, nada aparece.
// Regras em ../pendentes-por-nome.mjs. Usa só classes que a Segurança dos dados já usa.
import { useEffect, useRef, useState } from "react";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import {
  alunosParaAtribuir, atribuirPendenteGuardado, descartarPendenteGuardado, FRASE_DESCARTE_PENDENTE, listarPendentes, MOTIVOS_GUARDADO,
  type GrupoPendente,
} from "../pendentes-por-nome.mjs";
import { alunoArquivado } from "../arquivo-aluno.mjs";

type AlunoLista = { id: string; name: string; nickname?: string; quarantined?: boolean };
type Passo =
  | { tipo: "atribuir"; alunoId: string }
  | { tipo: "conflito"; alunoId: string }
  | { tipo: "descartar"; frase: string };

const dataBr = (valor: string | null) => (valor ? valor.split("-").reverse().join("/") : "");
const intervalo = (grupo: GrupoPendente) => {
  if (!grupo.inicio) return "sem data";
  return grupo.inicio === grupo.fim ? dataBr(grupo.inicio) : `de ${dataBr(grupo.inicio)} a ${dataBr(grupo.fim)}`;
};
const quantidade = (grupo: GrupoPendente) => `${grupo.registros} ${grupo.registros === 1 ? "registro" : "registros"}`;
const chaveGrupo = (grupo: GrupoPendente) => `${grupo.chaveDocumento}|${grupo.chavePendente}`;
const rotuloAluno = (aluno: AlunoLista) =>
  `${aluno.name}${aluno.nickname ? ` (${aluno.nickname})` : ""}${alunoArquivado(aluno) ? " · arquivado" : ""}`;

/**
 * Avisa as outras partes desta aba que o documento mudou (o mesmo evento "storage" de quando outra aba grava): o
 * controlador relê planos, frequência, histórico, trocas e cargas do armazenamento e não regrava dado velho por cima.
 */
function avisarMudanca(chave: string) {
  window.dispatchEvent(new StorageEvent("storage", { key: chave }));
}

export function PendentesPorNomePainel({ authorized, alunos }: { authorized: boolean; alunos: AlunoLista[] }) {
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState<string | null>(null);
  const [passo, setPasso] = useState<Passo | null>(null);
  const [escolhido, setEscolhido] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  // trava síncrona: um duplo clique chega antes de a tela redesenhar (regra 10)
  const gravando = useRef(false);

  useEffect(() => {
    const reler = () => setVersao((atual) => atual + 1);
    window.addEventListener("storage", reler);
    window.addEventListener("focus", reler);
    return () => { window.removeEventListener("storage", reler); window.removeEventListener("focus", reler); };
  }, []);

  if (!authorized || typeof window === "undefined") return null;
  void versao; // a lista é relida do armazenamento a cada desenho (versao força um desenho novo)
  const grupos = listarPendentes(appStorage);
  if (!grupos.length) return null; // sem pendentes, a seção nem aparece
  const candidatos = alunosParaAtribuir(alunos) as AlunoLista[];
  const nomeDoAluno = (id: string | null | undefined) => candidatos.find((aluno) => aluno.id === id)?.name || "um aluno";

  const fechar = () => { setAberto(null); setPasso(null); setErro(""); };
  const abrir = (grupo: GrupoPendente, novo: Passo) => { setAberto(chaveGrupo(grupo)); setPasso(novo); setErro(""); setAviso(""); };

  function atribuir(grupo: GrupoPendente, alunoId: string, escolhaPlano?: "manter" | "trocar") {
    if (gravando.current) return;
    gravando.current = true;
    try {
      const resultado = atribuirPendenteGuardado(appStorage, grupo.chaveDocumento, grupo.chavePendente, alunoId, escolhaPlano ? { escolhaPlano } : {});
      if (!resultado.aplicado) {
        if (resultado.motivo === "conflito-plano") { setPasso({ tipo: "conflito", alunoId }); return; }
        setErro(resultado.motivo === "ja-guardado"
          ? "Este plano já está guardado à parte. Escolha outro aluno ou descarte."
          : "Não foi possível atribuir. A lista pode ter mudado em outro computador: confira e tente de novo.");
        return;
      }
      avisarMudanca(grupo.chaveDocumento);
      setAviso(escolhaPlano === "manter"
        ? `O plano de ${nomeDoAluno(alunoId)} foi mantido. O plano guardado de "${grupo.nome}" continua nesta lista, com o motivo.`
        : `${grupo.tipo} de "${grupo.nome}" atribuído a ${nomeDoAluno(alunoId)}.`);
      fechar();
      setVersao((atual) => atual + 1);
    } finally {
      gravando.current = false;
    }
  }

  function descartar(grupo: GrupoPendente, frase: string) {
    if (gravando.current) return;
    gravando.current = true;
    try {
      const resultado = descartarPendenteGuardado(appStorage, grupo.chaveDocumento, grupo.chavePendente, frase);
      if (!resultado.aplicado) { setErro(resultado.motivo === "frase" ? `Digite ${FRASE_DESCARTE_PENDENTE} para confirmar.` : "Não foi possível descartar. Confira e tente de novo."); return; }
      avisarMudanca(grupo.chaveDocumento);
      setAviso(`${grupo.tipo} de "${grupo.nome}" descartado.`);
      fechar();
      setVersao((atual) => atual + 1);
    } finally {
      gravando.current = false;
    }
  }

  return (
    <section className="data-security-panel" aria-labelledby="pendentes-por-nome-title">
      <header>
        <h2 id="pendentes-por-nome-title" className="gr-pt">Dados guardados pelo nome</h2>
        <p>Dados antigos que não puderam ser ligados a um aluno: o nome guardado é de mais de um aluno, ou de nenhum aluno cadastrado. Escolha o aluno certo ou descarte o que não serve. Só para o professor administrador.</p>
      </header>
      {aviso && <p className="data-security-help" role="status">{aviso}</p>}
      <div className="data-security-operations">
        {grupos.map((grupo) => {
          const chave = chaveGrupo(grupo);
          const ativo = aberto === chave ? passo : null;
          const alunoId = escolhido[chave] || "";
          return (
            <section className="data-security-card" key={chave}>
              <header>
                <span aria-hidden="true">•</span>
                <div>
                  <h3 className="breakable">{grupo.nome || "Sem nome"}</h3>
                  <p>{grupo.tipo} · {quantidade(grupo)} · {intervalo(grupo)}</p>
                  {grupo.descartado && <p>{MOTIVOS_GUARDADO[grupo.descartado.motivo as keyof typeof MOTIVOS_GUARDADO] || "Guardado à parte."}{grupo.descartado.em ? ` Em ${dataBr(grupo.descartado.em.slice(0, 10))}.` : ""}</p>}
                </div>
              </header>
              {!ativo && (
                <div className="data-security-passwords single">
                  <label>Atribuir a este aluno
                    <select value={alunoId} onChange={(event) => setEscolhido({ ...escolhido, [chave]: event.target.value })}>
                      <option value="">Escolha o aluno</option>
                      {candidatos.map((aluno) => <option key={aluno.id} value={aluno.id}>{rotuloAluno(aluno)}</option>)}
                    </select>
                  </label>
                  <div className="backup-verification-actions">
                    <button type="button" className="primary" disabled={!alunoId} onClick={() => abrir(grupo, { tipo: "atribuir", alunoId })}>Atribuir a este aluno</button>
                    <button type="button" className="remove-button" onClick={() => abrir(grupo, { tipo: "descartar", frase: "" })}>Descartar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "atribuir" && (
                <div className="data-security-locked-note" role="alert">
                  <strong>Confirmar</strong>
                  <p>{grupo.tipo} guardado como &quot;{grupo.nome}&quot; ({quantidade(grupo)}) passa a ser de {nomeDoAluno(ativo.alunoId)}. O que este aluno já tem não é apagado.</p>
                  <div className="backup-verification-actions">
                    <button type="button" className="primary" onClick={() => atribuir(grupo, ativo.alunoId)}>Confirmar</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "conflito" && (
                <div className="data-security-locked-note" role="alert">
                  <strong>{nomeDoAluno(ativo.alunoId)} já tem um plano de treino</strong>
                  <p>Qual plano fica com o aluno? O outro não é apagado: fica guardado nesta lista, com o motivo.</p>
                  <div className="backup-verification-actions">
                    <button type="button" className="primary" onClick={() => atribuir(grupo, ativo.alunoId, "manter")}>Manter o plano do aluno</button>
                    <button type="button" className="secondary" onClick={() => atribuir(grupo, ativo.alunoId, "trocar")}>Trocar pelo plano guardado</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "descartar" && (
                <div className="restoration-danger">
                  <h4>Descartar estes dados</h4>
                  <p>{grupo.tipo} guardado como &quot;{grupo.nome}&quot; ({quantidade(grupo)}) sai desta lista e de todos os computadores.</p>
                  <label>Digite <strong>{FRASE_DESCARTE_PENDENTE}</strong>
                    <input className="data-security-restoration-input" type="text" value={ativo.frase} onChange={(event) => setPasso({ tipo: "descartar", frase: event.target.value })} />
                  </label>
                  <div className="backup-verification-actions">
                    <button type="button" className="remove-button" disabled={ativo.frase !== FRASE_DESCARTE_PENDENTE} onClick={() => descartar(grupo, ativo.frase)}>Confirmar descarte</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {aberto === chave && erro && <p className="data-security-error" role="alert">{erro}</p>}
            </section>
          );
        })}
      </div>
    </section>
  );
}
