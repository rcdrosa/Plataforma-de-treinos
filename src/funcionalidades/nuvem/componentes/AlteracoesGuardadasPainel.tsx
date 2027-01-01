"use client";
// Item 1.3 (M-20261231-01, decisão D1): «Alterações guardadas neste computador», dentro da Segurança dos dados, só para o
// professor administrador. Cada item é uma alteração feita aqui que não entrou na nuvem porque outro computador mudou a
// mesma parte antes (a nuvem ficou com a dele). «Usar esta versão» põe a versão guardada no lugar da atual (a nuvem
// recebe); «Descartar» tira a guardada da lista. Os dois pedem duas confirmações, a segunda com o nome do documento
// digitado (E3, M-20270101-01). Sem itens, nada aparece.
// Regras em ../alteracoes-guardadas.mjs. Usa só classes que a Segurança dos dados já usa (sem desenho novo).
import { useEffect, useRef, useState } from "react";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { atualizarStatusNuvem } from "../cliente-sincronizacao";
import { publicarItensNaTela } from "../aviso-guardadas";
import { alteracoesGuardadas, descartarAlteracaoGuardada, usarAlteracaoGuardada, type AlteracaoGuardada } from "../alteracoes-guardadas.mjs";

type Passo = { tipo: "usar-1" } | { tipo: "usar-2"; digitado: string } | { tipo: "descartar-1" } | { tipo: "descartar-2"; digitado: string };

const horaBr = (valor: string | null) => {
  if (!valor) return "hora desconhecida";
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "hora desconhecida";
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()} às ${dois(data.getHours())}:${dois(data.getMinutes())}`;
};
const deQuem = (item: AlteracaoGuardada) => (item.aluno ? ` · ${item.aluno}` : "");

/** Avisa as outras partes desta aba (o controlador relê o documento do armazenamento, como quando outra aba grava). */
function avisarMudanca(chave: string) {
  window.dispatchEvent(new StorageEvent("storage", { key: chave }));
}

export function AlteracoesGuardadasPainel({ authorized }: { authorized: boolean }) {
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState<string | null>(null);
  const [passo, setPasso] = useState<Passo | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  // trava síncrona: um duplo clique chega antes de a tela redesenhar (regra 10)
  const gravando = useRef(false);

  useEffect(() => {
    const reler = () => setVersao((atual) => atual + 1);
    window.addEventListener("storage", reler);
    window.addEventListener("focus", reler);
    // o motor da nuvem guarda itens novos sem evento nesta aba: relê de tempos em tempos enquanto a tela está aberta
    const intervalo = window.setInterval(reler, 5000);
    return () => { window.removeEventListener("storage", reler); window.removeEventListener("focus", reler); window.clearInterval(intervalo); };
  }, []);

  void versao; // a lista é relida do armazenamento a cada desenho
  const itens = !authorized || typeof window === "undefined" ? [] : alteracoesGuardadas(appStorage);
  // E2: a faixa do alto diz quantos itens esta lista mostra; ao sair da tela, volta a faixa de sempre
  const quantos = itens.length;
  useEffect(() => { publicarItensNaTela(quantos); }, [quantos]);
  useEffect(() => () => publicarItensNaTela(0), []);

  if (!authorized || typeof window === "undefined") return null;
  if (!itens.length) return aviso ? <p className="data-security-help" role="status">{aviso}</p> : null;

  const fechar = () => { setAberto(null); setPasso(null); setErro(""); };
  const abrir = (item: AlteracaoGuardada, novo: Passo) => { setAberto(item.id); setPasso(novo); setErro(""); setAviso(""); };

  function usar(item: AlteracaoGuardada, digitado: string) {
    if (gravando.current) return;
    gravando.current = true;
    try {
      const resultado = usarAlteracaoGuardada(appStorage, item.id, { confirmado: true, chaveDigitada: digitado });
      if (!resultado.ok) {
        setErro(resultado.motivo === "nao-encontrado"
          ? "Este item já saiu da lista (talvez em outra aba). Confira a lista de novo."
          : resultado.motivo === "nome-diferente" ? `Digite ${item.documento} exatamente como aparece.`
          : "Não foi possível usar esta versão. Nada foi mudado. Tente de novo.");
        return;
      }
      avisarMudanca(item.documento);
      atualizarStatusNuvem();
      setAviso(`${item.titulo}${deQuem(item)}: a versão guardada passou a valer e vai para a nuvem.`);
      fechar();
      setVersao((atual) => atual + 1);
    } finally {
      gravando.current = false;
    }
  }

  function descartar(item: AlteracaoGuardada, digitado: string) {
    if (gravando.current) return;
    gravando.current = true;
    try {
      const resultado = descartarAlteracaoGuardada(appStorage, item.id, { confirmado: true, chaveDigitada: digitado });
      if (!resultado.ok) {
        setErro(resultado.motivo === "nome-diferente" ? `Digite ${item.documento} exatamente como aparece.` : "Não foi possível descartar. Confira a lista e tente de novo.");
        return;
      }
      atualizarStatusNuvem();
      setAviso(`${item.titulo}${deQuem(item)}: a versão guardada foi descartada. A versão atual continua.`);
      fechar();
      setVersao((atual) => atual + 1);
    } finally {
      gravando.current = false;
    }
  }

  return (
    <section className="data-security-panel" aria-labelledby="alteracoes-guardadas-title">
      <header>
        <h2 id="alteracoes-guardadas-title" className="gr-pt">Alterações guardadas neste computador</h2>
        <p>Mudanças feitas neste computador que não foram para a nuvem, porque outro computador mudou a mesma informação antes. A versão do outro computador é a que vale agora. Para cada item, escolha se a versão guardada aqui passa a valer, ou descarte-a. Só para o administrador.</p>
      </header>
      {aviso && <p className="data-security-help" role="status">{aviso}</p>}
      <div className="data-security-operations">
        {itens.map((item) => {
          const ativo = aberto === item.id ? passo : null;
          return (
            <section className="data-security-card" key={item.id}>
              <header>
                <span aria-hidden="true">•</span>
                <div>
                  <h3 className="breakable">{item.titulo}{deQuem(item)}</h3>
                  <p>Guardado em {horaBr(item.hora)}{item.inteiro ? " · documento inteiro" : ""}</p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", columnGap: 20 }}>
                    <p className="breakable">Versão guardada: {item.resumo}</p>
                    <p className="breakable">Versão que vale agora: {item.resumoAtual}</p>
                  </div>
                </div>
              </header>
              {!ativo && (
                <div className="backup-verification-actions">
                  <button type="button" className="primary" onClick={() => abrir(item, { tipo: "usar-1" })}>Usar esta versão</button>
                  <button type="button" className="remove-button" onClick={() => abrir(item, { tipo: "descartar-1" })}>Descartar</button>
                </div>
              )}
              {ativo?.tipo === "usar-1" && (
                <div className="data-security-locked-note" role="alert">
                  <strong>Usar a versão guardada?</strong>
                  <p>{item.inteiro
                    ? `A versão guardada substitui o documento inteiro de ${item.titulo} em todos os computadores, e substitui também o que o outro computador gravou nesse documento.`
                    : `A versão guardada substitui a atual de ${item.titulo}${item.aluno ? ` de ${item.aluno}` : ""} em todos os computadores, e substitui também o que o outro computador gravou nessa parte.`}</p>
                  <div className="backup-verification-actions">
                    <button type="button" className="remove-button" onClick={() => setPasso({ tipo: "usar-2", digitado: "" })}>Sim, quero usar esta versão</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "usar-2" && (
                <div className="restoration-danger">
                  <h4>Última confirmação</h4>
                  <p>Para usar, digite o nome abaixo. É o nome técnico de onde fica {item.titulo}{item.aluno ? ` de ${item.aluno}` : ""}: a versão que vale agora é trocada e não dá para recuperar.</p>
                  <label>Digite <strong>{item.documento}</strong>
                    <input className="data-security-restoration-input" type="text" value={ativo.digitado} onChange={(event) => setPasso({ tipo: "usar-2", digitado: event.target.value })} />
                  </label>
                  <div className="backup-verification-actions">
                    <button type="button" className="remove-button" disabled={ativo.digitado.trim() !== item.documento} onClick={() => usar(item, ativo.digitado)}>Confirmar uso desta versão</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "descartar-1" && (
                <div className="data-security-locked-note" role="alert">
                  <strong>Descartar a versão guardada?</strong>
                  <p>Ela sai deste computador e não dá para recuperar. A versão atual (a do outro computador) continua valendo.</p>
                  <div className="backup-verification-actions">
                    <button type="button" className="remove-button" onClick={() => setPasso({ tipo: "descartar-2", digitado: "" })}>Sim, quero descartar</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {ativo?.tipo === "descartar-2" && (
                <div className="restoration-danger">
                  <h4>Última confirmação</h4>
                  <p>Para descartar, digite o nome abaixo. É o nome técnico de onde fica {item.titulo}{item.aluno ? ` de ${item.aluno}` : ""}: só esta versão guardada é apagada, nada mais.</p>
                  <label>Digite <strong>{item.documento}</strong>
                    <input className="data-security-restoration-input" type="text" value={ativo.digitado} onChange={(event) => setPasso({ tipo: "descartar-2", digitado: event.target.value })} />
                  </label>
                  <div className="backup-verification-actions">
                    <button type="button" className="remove-button" disabled={ativo.digitado.trim() !== item.documento} onClick={() => descartar(item, ativo.digitado)}>Confirmar descarte</button>
                    <button type="button" className="secondary" onClick={fechar}>Cancelar</button>
                  </div>
                </div>
              )}
              {aberto === item.id && erro && <p className="data-security-error" role="alert">{erro}</p>}
            </section>
          );
        })}
      </div>
    </section>
  );
}
