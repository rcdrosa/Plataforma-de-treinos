// "Base zerada" (item 3 do lote modo-base-real): marcador de ÉPOCA da base de dados na nuvem.
//
// Problema que resolve: se a nuvem for apagada, o primeiro navegador que ainda tem cópia local REENVIAVA tudo
// (sincronizacao-nuvem.mjs, reconcileDocument: "sumiu da nuvem: volta a ser inserido"), e ressuscitava os dados.
//
// O marcador é o documento `terra-base-zerada-v1` = { "epoca": "<texto curto>", "zeradoEm": "<data ISO>" }.
//   REGRA: o app NUNCA grava este documento. Só o LÊ. Quem o grava é o administrador do sistema, pelo conector do
//   Supabase (ver docs/base-real/ZERAR-A-BASE.md). Documento ausente = nenhuma época (comportamento de antes).
// Cada navegador guarda a última época que já tratou em `terra-base-epoca-vista-v1` (só deste navegador).
// Época diferente da vista: o motor guarda uma cópia do que há nas chaves sincronizadas em `terra-descartado-<época>-v1`
// (só deste navegador, nunca sobe), apaga as chaves sincronizadas locais e a fila de envio, grava a época vista e lê a
// nuvem como verdade. Ver tratarEpoca em sincronizacao-nuvem.mjs.

export const EPOCA_BASE_KEY = "terra-base-zerada-v1";
export const EPOCA_VISTA_KEY = "terra-base-epoca-vista-v1";

/** Texto do aviso mostrado uma vez na tela (com o botão "Entendi"). */
export function avisoBaseZerada(zeradoEm) {
  return `A base de dados foi zerada em ${dataDoAviso(zeradoEm)}. Os dados antigos deste aparelho foram guardados à parte e não voltam para a nuvem.`;
}

/** dd/mm/aaaa a partir da data ISO (só a parte civil: sem fuso, para o texto ser o mesmo em todo lugar). */
export function dataDoAviso(zeradoEm) {
  const achado = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(zeradoEm || ""));
  return achado ? `${achado[3]}/${achado[2]}/${achado[1]}` : "data não informada";
}

/** Lê o texto do documento. Devolve { epoca, zeradoEm } ou null (ausente, ilegível, sem época ou época vazia). */
export function lerEpoca(raw) {
  if (typeof raw !== "string") return null;
  try {
    const valor = JSON.parse(raw);
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
    const epoca = typeof valor.epoca === "string" ? valor.epoca.trim() : "";
    if (!epoca || epoca.length > 80) return null;
    return { epoca, zeradoEm: typeof valor.zeradoEm === "string" ? valor.zeradoEm : "" };
  } catch {
    return null;
  }
}

/** Chave da cópia do que foi descartado: só letras minúsculas, números, ponto, hífen e sublinhado na época. */
export function chaveDescartado(epoca) {
  const limpa = String(epoca).toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "sem-nome";
  return `terra-descartado-${limpa}-v1`;
}
/** É uma cópia de dado descartado? (o backup e o catálogo de chaves a reconhecem pelo formato.) */
export const ehChaveDescartado = (chave) => /^terra-descartado-[a-z0-9._-]+-v1$/.test(String(chave));

/**
 * Há treino concluído DEPOIS do zerar neste navegador? (impossível por construção: o motor trata a época antes de qualquer
 * gravação; só aconteceria com uma aba de versão antiga editando). Se houver, nada é apagado.
 * `historicoRaw` é o texto de terra-historico-treinos.
 */
export function temTreinoDepoisDoZerar(historicoRaw, zeradoEm) {
  const limite = Date.parse(zeradoEm);
  if (Number.isNaN(limite) || typeof historicoRaw !== "string") return false;
  let historico;
  try { historico = JSON.parse(historicoRaw); } catch { return false; }
  if (!historico || typeof historico !== "object") return false;
  const grupos = Array.isArray(historico) ? [historico] : Object.values(historico);
  for (const grupo of grupos) {
    const lista = Array.isArray(grupo) ? grupo : grupo && typeof grupo === "object" ? Object.values(grupo).flat() : [];
    for (const registro of lista) {
      const quando = Date.parse(registro?.completedAt);
      if (!Number.isNaN(quando) && quando > limite) return true;
    }
  }
  return false;
}
