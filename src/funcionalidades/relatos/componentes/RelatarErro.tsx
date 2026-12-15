"use client";
// Botão "Registrar erro" da FASE DE TESTE: aparece em todas as telas (dentro do portão da nuvem),
// abre uma caixa para descrever o problema e grava na tabela terra_relatos_erro do Supabase, com a tela,
// o perfil (só papel e id), o navegador e os últimos erros do console. Sem nuvem, só oferece "Copiar relato".
// PARA DESLIGAR: defina NEXT_PUBLIC_TERRA_RELATOS=0 no build, ou apague a linha <RelatarErro /> do CloudGate.
import { useEffect, useRef, useState } from "react";
import { appStorage } from "../../../compartilhado/armazenamento/app-storage";
import { getSupabase } from "../../nuvem/cliente-supabase";
import { instalarCapturaConsole } from "../captura-console.mjs";
import { LIMITE_DESCRICAO, montarRelato, perfilDaSessao, relatoComoTexto } from "../montar-relato.mjs";

const SESSAO_ACESSO_KEY = "terra-sessao-acesso-v1";

function relatosLigados() {
  try { return process.env.NEXT_PUBLIC_TERRA_RELATOS !== "0"; } catch { return true; }
}
function versaoDoApp() {
  try { return process.env.NEXT_PUBLIC_TERRA_VERSAO || ""; } catch { return ""; }
}

// instala já ao carregar o módulo, para pegar erros que acontecem antes de alguém abrir a caixa
const captura = typeof window !== "undefined" ? instalarCapturaConsole(window) : null;

function lerRelato(descricao: string) {
  const textoSessao = window.sessionStorage.getItem(SESSAO_ACESSO_KEY) ?? appStorage.getItem(SESSAO_ACESSO_KEY);
  return montarRelato({
    descricao,
    href: window.location.href,
    titulo: document.querySelector("h1")?.textContent || document.title,
    perfil: perfilDaSessao(textoSessao),
    navegador: {
      userAgent: navigator.userAgent,
      idioma: navigator.language,
      tela: `${window.screen.width}x${window.screen.height}`,
      janela: `${window.innerWidth}x${window.innerHeight}`,
      online: navigator.onLine,
    },
    consoleErros: captura?.ultimos() ?? [],
    versao: versaoDoApp(),
  });
}

const estiloBotao = { position: "fixed", right: 12, bottom: "calc(env(safe-area-inset-bottom, 0px) + 76px)", zIndex: 2000, minHeight: 44, minWidth: 44, padding: "0 14px", borderRadius: 22, border: "1px solid #d85f24", background: "#2a1d14", color: "#f5e6d3", font: "inherit", fontSize: 14, cursor: "pointer", boxShadow: "0 2px 10px rgba(0,0,0,.45)" } as const;
const estiloFundo = { position: "fixed", inset: 0, zIndex: 2001, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } as const;
const estiloCaixa = { background: "#1b1410", color: "#f5e6d3", border: "1px solid #d85f24", borderRadius: 12, padding: 16, width: "min(520px, 100%)", display: "flex", flexDirection: "column", gap: 10, font: "inherit" } as const;
const estiloCampo = { width: "100%", minHeight: 120, padding: 10, borderRadius: 8, border: "1px solid #6b4a32", background: "#120e0b", color: "#f5e6d3", font: "inherit", fontSize: 15, resize: "vertical" } as const;
const estiloAcao = { minHeight: 44, padding: "0 14px", borderRadius: 8, border: "1px solid #6b4a32", background: "transparent", color: "#f5e6d3", font: "inherit", cursor: "pointer" } as const;
const estiloPrincipal = { ...estiloAcao, background: "#d85f24", borderColor: "#d85f24", color: "#120e0b", fontWeight: 600 } as const;

export function RelatarErro() {
  const [aberto, setAberto] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [estado, setEstado] = useState<"parado" | "enviando">("parado");
  const [aviso, setAviso] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const supabase = getSupabase();

  useEffect(() => {
    if (!aberto) return;
    campo.current?.focus();
    const fechar = (evento: KeyboardEvent) => { if (evento.key === "Escape") setAberto(false); };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [aberto]);

  if (!relatosLigados()) return null;

  async function registrar() {
    if (!descricao.trim() || estado === "enviando") return;
    if (!supabase) { setAviso("Sem nuvem neste modo. Use “Copiar relato” e mande o texto para o Vinicius."); return; }
    setEstado("enviando");
    setAviso("");
    try {
      const { error } = await supabase.from("terra_relatos_erro").insert(lerRelato(descricao));
      if (error) throw error;
      setDescricao("");
      setAviso("Erro registrado. Obrigado! Pode continuar usando o app.");
    } catch (erro) {
      console.warn("[relato] não foi possível registrar o erro", erro);
      setAviso("Não consegui registrar agora (sem internet ou sem login). Seu texto continua aqui: use “Copiar relato” e mande por mensagem.");
    } finally {
      setEstado("parado");
    }
  }

  async function copiar() {
    if (!descricao.trim()) { setAviso("Escreva primeiro o que aconteceu."); return; }
    try {
      await navigator.clipboard.writeText(relatoComoTexto(lerRelato(descricao)));
      setAviso("Relato copiado. Cole numa mensagem para o Vinicius.");
    } catch {
      campo.current?.select();
      setAviso("Não consegui copiar sozinho. O texto da descrição está selecionado: use Ctrl+C.");
    }
  }

  return (
    <>
      <button type="button" style={estiloBotao} data-relato-botao onClick={() => { setAviso(""); setAberto(true); }} aria-haspopup="dialog">Registrar erro</button>
      {aberto && (
        <div style={estiloFundo} data-relato-fundo>
          <div role="dialog" aria-modal="true" aria-labelledby="relato-titulo" style={estiloCaixa}>
            <h2 id="relato-titulo" style={{ margin: 0, fontSize: 18 }}>Registrar erro</h2>
            <label htmlFor="relato-texto" style={{ fontSize: 14 }}>O que aconteceu nesta tela? O que você esperava ver?</label>
            <textarea id="relato-texto" ref={campo} style={estiloCampo} value={descricao} maxLength={LIMITE_DESCRICAO} onChange={(evento) => setDescricao(evento.target.value)} />
            <p style={{ margin: 0, fontSize: 12, opacity: 0.8 }}>Vai junto: a tela, o seu perfil (só o papel), o navegador e os últimos erros do console. Nenhuma senha nem PIN.</p>
            {aviso && <p role="status" style={{ margin: 0, fontSize: 14 }}>{aviso}</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button type="button" style={estiloAcao} onClick={() => setAberto(false)}>Fechar</button>
              <button type="button" style={estiloAcao} onClick={() => void copiar()}>Copiar relato</button>
              <button type="button" style={estiloPrincipal} disabled={estado === "enviando" || !descricao.trim()} onClick={() => void registrar()}>{estado === "enviando" ? "Enviando…" : "Registrar erro"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
