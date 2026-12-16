// Abrir um perfil a partir do portal (escolha de perfil e Acompanhamento).
//
// E1 (ordem do Vinicius, 17/12, mais nova que o C1): o perfil (aluno, professor ou professor administrador)
// abre numa ABA NOVA e a aba do portal fica como está. É um link comum (<a target="_blank" rel="noopener">),
// clicado pela própria pessoa: o navegador não bloqueia, como faria com window.open depois de código assíncrono.
// Com rel="noopener" a aba nova não recebe o sessionStorage do portal: ela pede o PIN do perfil como sempre e
// sair dela (Encerrar sessão, fim do treino) não mexe na sessão da aba do portal.
// O que não é perfil (novo treino, criador de treino e o resto) continua na mesma aba.
//
// C1 (Ricardo), alterado pelo E1: "Voltar ao Acompanhamento" fica só para quando o professor administrador
// abriu o endereço do aluno direto na MESMA aba (a sessão dele está nesta aba). Leva ao painel sem novo PIN.
import { escreverRota } from "./rotas.mjs";

export const ABA_NOVA = Object.freeze({ target: "_blank", rel: "noopener" });

/** Endereço do perfil para o link do portal; null quando o perfil não tem id (nunca monta aluno pelo nome). */
export function enderecoDoPerfil(perfil, base = "") {
  const papel = perfil?.role || "practitioner";
  const id = typeof perfil?.id === "string" ? perfil.id : "";
  if (papel === "guild-master") return escreverRota({ papel: "guild-master" }, base);
  if (!id) return null;
  if (papel === "counselor") return escreverRota({ papel: "counselor", "perfil-admin": id }, base);
  if (papel === "practitioner") return escreverRota({ perfil: id }, base);
  return null;
}

// D4 (Ricardo): a consulta do Calendário de treinos concluídos PRECISA de window.open (a aba do portal entrega a
// autorização à aba nova por postMessage). Ela só é chamada dentro do próprio clique; se o navegador bloquear
// mesmo assim, a tela avisa em vez de não fazer nada.
export const AVISO_POPUP_BLOQUEADO = "Permita janelas pop-up para abrir a consulta";

/** Abre a consulta numa aba nova com a função `abrir` (window.open). Bloqueada: { filha: null, aviso }. */
export function abrirAbaDaConsulta(abrir, url) {
  let filha = null;
  try { filha = abrir(url, "_blank") || null; } catch { filha = null; }
  return filha ? { filha, aviso: "" } : { filha: null, aviso: AVISO_POPUP_BLOQUEADO };
}

/** Destino do "Voltar ao Acompanhamento" (C1) ou null quando o botão não deve aparecer. */
export function enderecoVoltarAoAcompanhamento({ sessao, abaDoAluno } = {}, base = "") {
  if (!abaDoAluno || sessao?.role !== "guild-master" || sessao?.profileId !== "guild-master") return null;
  return escreverRota({ area: "treinador", papel: "guild-master", aba: "acompanhamento" }, base);
}
