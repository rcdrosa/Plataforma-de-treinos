// Monta o relato de erro da fase de teste (puro: recebe os dados do navegador, não lê nada sozinho).
import { removerEmails } from "./captura-console.mjs";

export const LIMITE_DESCRICAO = 4000;
const PARAMETROS_SENSIVEIS = /^(chave|senha|pin|token|nonce|key|password|access_token|refresh_token)$/i;

/** Tira de um endereço os valores de parâmetros que podem ser segredo (chave da consulta do Mestre etc.). */
export function limparEndereco(href) {
  try {
    const url = new URL(href);
    for (const nome of [...url.searchParams.keys()]) if (PARAMETROS_SENSIVEIS.test(nome)) url.searchParams.set(nome, "…");
    url.hash = url.hash.replace(/(chave|senha|pin|token|access_token|refresh_token)=[^&]*/gi, "$1=…");
    return url.toString().slice(0, 600);
  } catch {
    return String(href || "").slice(0, 600);
  }
}

/** Perfil logado agora: só papel e id (nunca PIN nem nome). */
export function perfilDaSessao(textoSessao) {
  try {
    const sessao = JSON.parse(textoSessao || "null");
    if (!sessao || typeof sessao !== "object") return null;
    return { papel: String(sessao.role ?? "").slice(0, 40), id: String(sessao.profileId ?? "").slice(0, 120) };
  } catch {
    return null;
  }
}

export function montarRelato({ descricao, href, titulo, perfil, navegador, consoleErros, versao }) {
  const texto = String(descricao ?? "").trim().slice(0, LIMITE_DESCRICAO);
  return {
    descricao: texto,
    tela: String(titulo || "").trim().slice(0, 300),
    url: limparEndereco(href),
    perfil: perfil ?? null,
    navegador: navegador ?? null,
    // A5 (LGPD): o texto do console já chega sem e-mail da captura; aqui a regra vale de novo para qualquer origem.
    console_erros: Array.isArray(consoleErros) ? consoleErros.slice(-10).map((item) => (item && typeof item === "object" && "texto" in item ? { ...item, texto: removerEmails(item.texto) } : item)) : [],
    versao_app: String(versao || "").slice(0, 80),
  };
}

/** Texto para o botão "Copiar relato" (colar numa mensagem, quando não há nuvem). */
export function relatoComoTexto(relato, agora = new Date()) {
  const linhas = [
    `RELATO DE ERRO — ${agora.toISOString()}`,
    `O que aconteceu: ${relato.descricao}`,
    `Tela: ${relato.tela || "(sem título)"}`,
    `Endereço: ${relato.url}`,
    `Perfil: ${relato.perfil ? `${relato.perfil.papel} / ${relato.perfil.id}` : "(sem perfil aberto)"}`,
    `Navegador: ${relato.navegador ? JSON.stringify(relato.navegador) : "(desconhecido)"}`,
  ];
  if (relato.console_erros.length) linhas.push("Últimos erros do console:", ...relato.console_erros.map((item) => `- [${item.nivel}] ${item.texto}`));
  return linhas.join("\n");
}
