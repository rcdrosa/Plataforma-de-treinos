"use client";
// Planeta Terrinha, administração > Baús (M-20261225-02, item 3.7): os lugares do mundo real dos baús (a charada
// leva ao lugar; lá a criança acha a senha). Só a equipe logada vê esta aba (a administração fica depois do PIN, e a
// tabela kids_lugares_reais só responde para a equipe).
//   - a lista atual (lugar e charada; a senha escondida até «Ver senhas»);
//   - «Colar da planilha»: o texto copiado do Excel (tabulação), ou com «;» ou «,», ou um arquivo .csv/.txt; a linha
//     de título com «lugar» é ignorada; a prévia mostra quantos lugares entram e os erros de cada linha; senha
//     repetida é só aviso. Com erro, «Trocar a lista» fica desligado (corrigir na planilha e colar de novo);
//   - «Trocar a lista»: a atual é aposentada (nunca apagada) e a nova entra embaralhada; as crianças continuam na
//     posição em que estão;
//   - «Usar lista de demonstração (8 lugares inventados)».
// Sem o 009: a lista de demonstração, e importar fica desligado.
import { useMemo, useState } from "react";
import { LUGARES_DEMONSTRACAO } from "../../dados/lugares-demonstracao.mjs";
import { lerPlanilhaDeLugares } from "../../lugares-baus.mjs";
import type { RepositorioKids } from "../../repositorio-kids.mjs";
import { AvisoGravacao, contar, useGravacao, type DadosAdmin } from "./comum";

/** O arquivo como texto: UTF-8; se não for (o .csv do Excel em português costuma vir em Windows-1252), Windows-1252. */
async function textoDoArquivo(arquivo: File) {
  const bytes = await arquivo.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return new TextDecoder("windows-1252").decode(bytes); }
}

type Troca = { origem: "planilha" | "demonstracao"; linhas: Array<{ lugar: string; charada: string; senha: string }> };

export function AbaBaus({ dados, repo, recarregar }: { dados: DadosAdmin; repo: RepositorioKids; recarregar: () => void }) {
  const [verSenhas, setVerSenhas] = useState(false);
  const [texto, setTextoBruto] = useState("");
  const [confirmar, setConfirmar] = useState<Troca | null>(null);
  const troca = useGravacao();
  const { limparErro } = troca;
  // mexeu no texto: o aviso vermelho sai (o padrão do PR 30); a prévia é refeita
  const setTexto = (t: string) => { limparErro(); setConfirmar(null); setTextoBruto(t); };
  const previa = useMemo(() => (texto.trim() ? lerPlanilhaDeLugares(texto) : null), [texto]);
  const n = dados.lugares.length;
  const podeImportar = dados.com009 && !troca.ocupado;

  async function trocar(t: Troca) {
    setConfirmar(null);
    const ok = await troca.rodar(async () => { await repo.importarLugares(t.linhas); },
      t.origem === "demonstracao" ? "Pronto: os baús usam a lista de demonstração (8 lugares inventados)." : `Pronto: a lista nova tem ${contar(t.linhas.length, "lugar", "lugares")}, embaralhados.`);
    if (ok) { setTextoBruto(""); recarregar(); }
  }

  return (
    <div data-kids="aba-baus">
      <div className="kj-ad-tit"><div><h2>Baús</h2><p>Os lugares de verdade dos baús: a charada leva ao lugar, e lá a criança acha a senha. Cada baú pega o próximo lugar da lista, e cada criança anda pela lista no seu ritmo.</p></div></div>
      <div className="kj-ad-card" data-kids="lista-lugares">
        <h3>🧰 Lista atual: <span data-kids="total-lugares">{contar(n, "lugar", "lugares")}</span>{dados.lugaresDemo && <span className="kj-ad-tag kj-ad-am" style={{ marginLeft: 8 }} data-kids="lista-demonstracao">demonstração (inventada)</span>}</h3>
        {!n && <div className="kj-ad-vazio" data-kids="sem-lugares-lista">Nenhum lugar cadastrado. Cole a lista da planilha abaixo.</div>}
        {dados.lugares.map((l, i) => (
          <div key={l.id} className="kj-ad-linha" data-kids="linha-lugar">
            <span className="kj-ad-n">{i + 1}</span>
            <b style={{ flex: 1, minWidth: 0 }}>{l.lugar}</b>
            <span className="kj-ad-sub" style={{ flex: 2, minWidth: 0 }}>{l.charada}</span>
            <span className="kj-ad-tag" data-kids="senha-lugar" style={{ minWidth: 48, textAlign: "center" }}>{verSenhas ? l.senha : "•".repeat(Math.min(4, l.senha.length))}</span>
          </div>
        ))}
        {n > 0 && (
          <div className="kj-ad-acoes">
            <button type="button" className="kj-ad-btn kj-ad-peq" data-kids="ver-senhas" aria-pressed={verSenhas} onClick={() => setVerSenhas((v) => !v)}>{verSenhas ? "Esconder senhas" : "Ver senhas"}</button>
          </div>
        )}
      </div>

      <div className="kj-ad-card" data-kids="importar-lugares" style={{ marginTop: 20 }}>
        <h3>📋 Colar da planilha</h3>
        <p className="kj-ad-dica">No Excel, selecione as 3 colunas na ordem lugar, charada, senha e copie (Ctrl+C); depois cole aqui. A linha de título com «lugar» é ignorada. Também vale texto separado por «;» ou «,» ou um arquivo .csv ou .txt. A senha é só de números (até 12).</p>
        <textarea value={texto} rows={6} style={{ width: "100%", boxSizing: "border-box", fontFamily: "inherit" }} placeholder={"lugar\tcharada\tsenha"} aria-label="Lista colada da planilha" data-kids="texto-planilha" disabled={!dados.com009} onChange={(e) => setTexto(e.target.value)} />
        <div className="kj-ad-acoes">
          <label className="kj-ad-btn kj-ad-peq" style={{ cursor: dados.com009 ? "pointer" : "default", opacity: dados.com009 ? 1 : 0.5 }}>
            Escolher arquivo .csv ou .txt
            <input type="file" accept=".csv,.txt,text/csv,text/plain" hidden disabled={!dados.com009} data-kids="arquivo-planilha"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void textoDoArquivo(f).then(setTexto, () => troca.avisar("Não consegui ler o arquivo.")); }} />
          </label>
        </div>
        {previa && (
          <div data-kids="previa-lugares">
            <p><b data-kids="previa-total" data-total={previa.linhas.length}>{previa.linhas.length === 1 ? "1 lugar será importado" : `${previa.linhas.length} lugares serão importados`}</b>
              {previa.erros.length > 0 && <span data-kids="previa-com-erros"> · {contar(previa.erros.length, "linha com erro", "linhas com erro")} (corrija na planilha e cole de novo)</span>}</p>
            {previa.erros.map((e) => <p key={e.linha} className="kj-ad-gravacao kj-ad-gravacao-erro" data-kids="erro-linha">{e.mensagem}</p>)}
            {previa.avisos.map((a) => <p key={a} className="kj-ad-aviso kj-ad-aviso-ambar" data-kids="aviso-linha">{a}</p>)}
          </div>
        )}
        <div className="kj-ad-acoes">
          <button type="button" className="kj-ad-btn kj-ad-pri" data-kids="trocar-lista" disabled={!podeImportar || !previa || !previa.linhas.length || previa.erros.length > 0}
            onClick={() => previa && setConfirmar({ origem: "planilha", linhas: previa.linhas.map(({ lugar, charada, senha }) => ({ lugar, charada, senha })) })}>Trocar a lista</button>
          <button type="button" className="kj-ad-btn" data-kids="usar-demonstracao" disabled={!podeImportar}
            onClick={() => setConfirmar({ origem: "demonstracao", linhas: LUGARES_DEMONSTRACAO.map(({ lugar, charada, senha }) => ({ lugar, charada, senha })) })}>Usar lista de demonstração (8 lugares inventados)</button>
        </div>
        {confirmar && (
          <div className="kj-ad-card" data-kids="confirmar-troca">
            <p className="kj-ad-aviso kj-ad-aviso-ambar" role="alert" data-kids="texto-confirmar-troca">A lista atual ({contar(n, "lugar", "lugares")}) será aposentada e a nova ({confirmar.linhas.length}) entra embaralhada. As crianças continuam na posição em que estão.</p>
            <div className="kj-ad-acoes">
              <button type="button" className="kj-ad-btn kj-ad-pri" disabled={troca.ocupado} data-kids="sim-trocar" onClick={() => void trocar(confirmar)}>Sim, trocar</button>
              <button type="button" className="kj-ad-btn" disabled={troca.ocupado} data-kids="nao-trocar" onClick={() => setConfirmar(null)}>Não</button>
            </div>
          </div>
        )}
        <AvisoGravacao g={troca.g} onde="lugares" />
        {!dados.com009 && <p className="kj-ad-dica" data-kids="baus-sem-009">Importar a lista liga depois da atualização 009 do banco. Até lá, os baús usam a lista de demonstração.</p>}
      </div>
    </div>
  );
}
