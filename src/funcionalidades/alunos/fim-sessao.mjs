// Fim da sessão do aluno (regras puras; quem chama passa o sessionStorage e o location).
// C8: depois do treino a sessão continua encerrando e a escolha de perfil mostra "Sessão encerrada".
import { clearAccessSession } from "../treinadores/perfis-treinador.mjs";
import { gravarModulo } from "../area-logada/modulo-ativo.mjs";

const PARAMETRO_AVISO = "aviso";
const AVISO_SESSAO_ENCERRADA = "sessao-encerrada";
export const AVISO_SESSAO_ENCERRADA_TEXTO = "Sessão encerrada";

function prefixo(base) {
  return String(base || "").replace(/\/+$/, "");
}

/** Endereço da escolha de perfil com o aviso de sessão encerrada. */
export function enderecoAposTreino(base = "") {
  return `${prefixo(base)}/?${PARAMETRO_AVISO}=${AVISO_SESSAO_ENCERRADA}`;
}

export function lerAvisoSessaoEncerrada(search) {
  return new URLSearchParams(search || "").get(PARAMETRO_AVISO) === AVISO_SESSAO_ENCERRADA;
}

/** Mesmo endereço sem o aviso (para o F5 não repetir); null quando não há aviso a tirar. */
export function enderecoSemAviso(pathname, search, hash = "") {
  if (!lerAvisoSessaoEncerrada(search)) return null;
  const consulta = new URLSearchParams(search || "");
  consulta.delete(PARAMETRO_AVISO);
  const resto = consulta.toString();
  return `${pathname}${resto ? `?${resto}` : ""}${hash || ""}`;
}

/**
 * D3: abandonar o treino volta à escolha de perfil e o endereço deixa de apontar para o treino
 * (antes ficava /aluno/<id>/treino-de-hoje). Troca o endereço sem recarregar e sem criar entrada no histórico;
 * não dispara "popstate" (o roteador reagiria a uma navegação que não houve).
 */
export function limparEnderecoDoTreino({ janela, sessionStorage, base = "" }) {
  gravarModulo(sessionStorage, "treinos");
  janela.history.replaceState(janela.history.state, "", `${prefixo(base)}/`);
}

/**
 * Encerra a sessão depois do treino: termina a sessão de acesso desta aba, fica no módulo Treinos
 * (a escolha de perfil, não o menu dos módulos) e navega com o aviso.
 */
export function encerrarSessaoAposTreino({ sessionStorage, location, base = "" }) {
  clearAccessSession(sessionStorage);
  gravarModulo(sessionStorage, "treinos");
  location.assign(enderecoAposTreino(base));
}

/** C2 (M-20261230-02): quanto esperar (ms) para ver se a aba fechou antes de voltar à escolha de perfil. */
export const ESPERA_FECHAR_ABA_MS = 300;

/**
 * C2: no fim do treino na aba própria do aluno, tenta FECHAR a aba (window.close). O navegador só deixa fechar a aba
 * que um script abriu (ou que só tem uma página no histórico); se a aba continua aberta depois de `espera` ms, faz o
 * de sempre (encerrarSessaoAposTreino: escolha de perfil com «Sessão encerrada»). A sessão de acesso termina antes,
 * nos dois caminhos. `agendar` e `janela` vêm de fora (no app, window.setTimeout e window).
 */
export function encerrarSessaoFechandoAba({ janela, sessionStorage, location, base = "", espera = ESPERA_FECHAR_ABA_MS, agendar }) {
  clearAccessSession(sessionStorage);
  try { janela.close(); } catch { /* sem fechar: segue para a escolha de perfil */ }
  const depois = () => { if (!janela.closed) encerrarSessaoAposTreino({ sessionStorage, location, base }); };
  (agendar || ((f, ms) => janela.setTimeout(f, ms)))(depois, espera);
}
