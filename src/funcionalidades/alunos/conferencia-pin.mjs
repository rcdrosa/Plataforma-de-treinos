// C3 (Ricardo): conferência ÚNICA de PIN do app (aluno, professor e professor administrador).
//
// - 5 erros seguidos no mesmo perfil bloqueiam novas tentativas por 1 minuto; acertar zera a contagem.
//   A contagem fica no localStorage (TENTATIVAS_PIN_KEY, gravada pelo appStorage): vale para todas as abas
//   deste navegador, então abrir outra aba não dá novas tentativas. É técnica deste aparelho: "exclude" no
//   BACKUP_STORAGE_CATALOG (fora do backup e da nuvem). Nunca guarda o PIN tentado, só o número de erros.
// - O PIN do professor administrador mora no documento dele (terra-perfil-administrador-v1, campo "pin"),
//   que já sincroniza com a nuvem e entra no backup. Sem PIN guardado vale o inicial 0000, que precisa ser
//   trocado na primeira entrada (tela própria: 4 números + confirmação; 0000 recusado).
// - Sem hash de PIN (fora deste lote).
// Funções puras sobre o armazenamento recebido; o relógio (agora, em ms) é passado por quem chama.
import { ADMINISTRADOR_AVATARS, PERFIL_ADMINISTRADOR_STORAGE_KEY, normalizePerfilAdministrador } from "../gamificacao/catalogo-avatares-equipe.mjs";
import { INITIAL_PERFIL_PIN } from "./pin-perfil.mjs";
import { propriaDe } from "../../compartilhado/utilitarios/propriedade-propria.mjs";

export const TENTATIVAS_PIN_KEY = "terra-tentativas-pin-v1";
export const MAX_ERROS_PIN = 5;
export const BLOQUEIO_PIN_MS = 60_000;
export const PIN_INICIAL_ADMINISTRADOR = INITIAL_PERFIL_PIN;

const PIN_VALIDO = /^\d{4}$/;
const SEM_ERRO = Object.freeze({ erros: 0, bloqueadoAte: 0, bloqueado: false, segundosRestantes: 0 });
const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);

/** Qual contagem usar: uma por perfil ("" = perfil sem id, que nunca entra). */
export function chavePerfilPin(perfil) {
  const papel = perfil?.role || "practitioner";
  if (papel === "guild-master") return "administrador";
  const id = typeof perfil?.id === "string" ? perfil.id : "";
  if (!id) return "";
  if (papel === "counselor") return `professor:${id}`;
  return papel === "practitioner" ? `aluno:${id}` : "";
}

/** Segundos da contagem regressiva (0 = livre). */
export function segundosRestantesBloqueio(bloqueadoAte, agora) {
  if (!bloqueadoAte) return 0;
  return Math.min(BLOQUEIO_PIN_MS / 1000, Math.max(0, Math.ceil((bloqueadoAte - agora) / 1000)));
}

function lerMapa(storage) {
  try {
    const valor = JSON.parse(storage?.getItem?.(TENTATIVAS_PIN_KEY) || "null");
    return ehObjeto(valor) ? valor : {};
  } catch { return {}; }
}

function lerRegistro(storage, chave) {
  const registro = chave ? propriaDe(lerMapa(storage), chave) : undefined;
  if (!ehObjeto(registro)) return { erros: 0, bloqueadoAte: 0 };
  const erros = Number.isInteger(registro.erros) && registro.erros > 0 ? registro.erros : 0;
  const bloqueadoAte = Number.isFinite(registro.bloqueadoAte) && registro.bloqueadoAte > 0 ? registro.bloqueadoAte : 0;
  return { erros, bloqueadoAte };
}

/** Grava só registros válidos e ainda úteis (bloqueio vencido sai). Mapa vazio apaga a chave. */
function gravarMapa(storage, chave, registro, agora) {
  const atual = Object.entries(lerMapa(storage)).filter(([nome, item]) => nome !== chave && ehObjeto(item)
    && Number.isInteger(item.erros) && item.erros > 0 && !(Number.isFinite(item.bloqueadoAte) && item.bloqueadoAte > 0 && item.bloqueadoAte <= agora));
  if (registro) atual.push([chave, registro]);
  if (atual.length) storage.setItem(TENTATIVAS_PIN_KEY, JSON.stringify(Object.fromEntries(atual)));
  else if (storage.getItem(TENTATIVAS_PIN_KEY) !== null) storage.removeItem(TENTATIVAS_PIN_KEY);
}

/** Momento (ms) em que o bloqueio gravado acaba; 0 sem bloqueio. Só leitura (a tela compara com o relógio). */
export function lerBloqueioPin(storage, chave) {
  return lerRegistro(storage, chave).bloqueadoAte;
}

export function estadoTentativasPin(storage, chave, agora) {
  const { erros, bloqueadoAte } = lerRegistro(storage, chave);
  if (bloqueadoAte && bloqueadoAte > agora) return { erros: MAX_ERROS_PIN, bloqueadoAte, bloqueado: true, segundosRestantes: segundosRestantesBloqueio(bloqueadoAte, agora) };
  if (bloqueadoAte) return { ...SEM_ERRO }; // o minuto passou: começa do zero
  return { erros, bloqueadoAte: 0, bloqueado: false, segundosRestantes: 0 };
}

export function registrarErroPin(storage, chave, agora) {
  const atual = estadoTentativasPin(storage, chave, agora);
  if (atual.bloqueado || !chave) return atual;
  const erros = atual.erros + 1;
  const bloqueadoAte = erros >= MAX_ERROS_PIN ? agora + BLOQUEIO_PIN_MS : 0;
  gravarMapa(storage, chave, { erros: bloqueadoAte ? MAX_ERROS_PIN : erros, bloqueadoAte }, agora);
  return { erros: bloqueadoAte ? MAX_ERROS_PIN : erros, bloqueadoAte, bloqueado: Boolean(bloqueadoAte), segundosRestantes: segundosRestantesBloqueio(bloqueadoAte, agora) };
}

export function zerarTentativasPin(storage, chave, agora = 0) {
  if (!chave || propriaDe(lerMapa(storage), chave) === undefined) return;
  gravarMapa(storage, chave, null, agora);
}

// ---------- PIN do professor administrador ----------
function lerPerfilAdministrador(storage) {
  try { return normalizePerfilAdministrador(JSON.parse(storage?.getItem?.(PERFIL_ADMINISTRADOR_STORAGE_KEY) || "null")); } catch { return null; }
}

export function pinAdministradorAtual(storage) {
  const pin = lerPerfilAdministrador(storage)?.pin;
  return typeof pin === "string" && PIN_VALIDO.test(pin) ? pin : PIN_INICIAL_ADMINISTRADOR;
}

export function precisaTrocarPinAdministrador(storage) {
  return pinAdministradorAtual(storage) === PIN_INICIAL_ADMINISTRADOR;
}

export function validarNovoPinAdministrador(pin, confirmacao) {
  if (typeof pin !== "string" || !PIN_VALIDO.test(pin)) return { ok: false, campo: "pin", erro: "O PIN deve ter 4 números." };
  if (pin === PIN_INICIAL_ADMINISTRADOR) return { ok: false, campo: "pin", erro: "Escolha um PIN diferente de 0000." };
  if (confirmacao !== pin) return { ok: false, campo: "confirmacao", erro: "A confirmação não confere com o novo PIN." };
  return { ok: true };
}

/** Grava o novo PIN no documento do administrador (mantém o avatar escolhido). Recusado não grava nada. */
export function gravarPinAdministrador(storage, pin, confirmacao) {
  const validacao = validarNovoPinAdministrador(pin, confirmacao);
  if (!validacao.ok) return validacao;
  const atual = lerPerfilAdministrador(storage);
  const documento = { version: 1, avatarId: atual?.avatarId || ADMINISTRADOR_AVATARS[0].id, pin };
  storage.setItem(PERFIL_ADMINISTRADOR_STORAGE_KEY, JSON.stringify(documento));
  return { ok: true, documento };
}

// ---------- a conferência ----------
/** O ÚNICO lugar que compara um PIN digitado com o PIN do perfil. */
export function conferirPinPerfil(storage, perfil, candidato) {
  if (typeof candidato !== "string" || !PIN_VALIDO.test(candidato)) return false;
  if (perfil?.role === "guild-master") return candidato === pinAdministradorAtual(storage);
  return typeof perfil?.pin === "string" && PIN_VALIDO.test(perfil.pin) && candidato === perfil.pin;
}

/** Uma tentativa completa: bloqueio, conferência, contagem. resultado: "ok" | "errado" | "bloqueado". */
export function tentarPin({ storage, perfil, candidato, agora }) {
  const chave = chavePerfilPin(perfil);
  if (!chave) return { resultado: "errado", ...SEM_ERRO, precisaTrocar: false };
  const antes = estadoTentativasPin(storage, chave, agora);
  if (antes.bloqueado) return { resultado: "bloqueado", ...antes, precisaTrocar: false };
  if (conferirPinPerfil(storage, perfil, candidato)) {
    zerarTentativasPin(storage, chave, agora);
    return { resultado: "ok", ...SEM_ERRO, precisaTrocar: perfil?.role === "guild-master" && precisaTrocarPinAdministrador(storage) };
  }
  const depois = registrarErroPin(storage, chave, agora);
  return { resultado: depois.bloqueado ? "bloqueado" : "errado", ...depois, precisaTrocar: false };
}
