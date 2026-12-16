// Dados pessoais dos perfis (LGPD, Parte A do lote regras-ricardo-lgpd).
// O aluno guarda só o necessário: nome, apelido opcional e a escolha de avatar
// (avatarVariant "a" = Avatar 1, "b" = Avatar 2). O professor guarda nome e a imagem (Avatar 1/2).
// Estas funções são a regra única que limpa um perfil vindo de qualquer lugar (navegador, nuvem, backup antigo).
import { normalizarVarianteAvatar } from "../gamificacao/catalogo-avatares.mjs";
import { ROTULO_PROFESSOR, TREINADORES_STORAGE_KEY } from "../treinadores/perfis-treinador.mjs";
import { ALUNO_APELIDO_MAX_LENGTH as APELIDO_MAX } from "./cadastro-aluno.mjs";

export const ALUNOS_STORAGE_KEY = "terra-alunos";
const CAMPOS_PESSOAIS_ANTIGOS = ["birthDate", "avatarGender"];
const CAMPOS_PROFESSOR_ANTIGOS = ["presentation", "avatarGender", "birthDate"];

const ehObjeto = (valor) => Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);

// A1/A2/A3/A4: sem data de nascimento; o gênero (avatarGender) vira avatarVariant
// (female -> a, male -> b; Cunhã sempre a; sem nada -> a); apelido só se for texto não vazio.
// Não muda nenhum outro campo. Idempotente.
export function limparPerfilAluno(perfil) {
  if (!ehObjeto(perfil)) return perfil;
  const limpo = { ...perfil, avatarVariant: normalizarVarianteAvatar(perfil) };
  for (const campo of CAMPOS_PESSOAIS_ANTIGOS) delete limpo[campo];
  const apelido = typeof limpo.nickname === "string" ? limpo.nickname.replace(/\s+/g, " ").trim().slice(0, APELIDO_MAX) : "";
  if (apelido) limpo.nickname = apelido;
  else delete limpo.nickname;
  return limpo;
}

// A2/A4: o professor perde a forma de apresentação (Conselheira/Conselheiro), o gênero e a data de nascimento;
// o cargo fica neutro ("Professor"). A imagem guardada (avatarSrc) não muda. Idempotente.
export function limparPerfilProfessor(perfil) {
  if (!ehObjeto(perfil)) return perfil;
  const limpo = { ...perfil };
  for (const campo of CAMPOS_PROFESSOR_ANTIGOS) delete limpo[campo];
  if ("roleLabel" in limpo) limpo.roleLabel = ROTULO_PROFESSOR;
  return limpo;
}

function migrarLista(armazenamento, chave, limpar) {
  const bruto = armazenamento.getItem(chave);
  if (bruto === null || bruto === undefined) return false;
  let lista;
  try { lista = JSON.parse(bruto); } catch { return false; }
  if (!Array.isArray(lista)) return false;
  const limpa = lista.map(limpar);
  const texto = JSON.stringify(limpa);
  if (texto === JSON.stringify(lista)) return false;
  armazenamento.setItem(chave, texto);
  return true;
}

// A4: roda na abertura do app. Recebe o appStorage (a porta única de gravação, que avisa a nuvem),
// regrava "terra-alunos" e "terra-treinadores-v1" SÓ quando há o que limpar e devolve as chaves regravadas.
// Vale para dado local, dado que veio da nuvem e backup antigo restaurado (a restauração grava o bruto;
// a limpeza acontece aqui, na abertura seguinte). Rodar de novo não grava nada.
export function migrarDadosPessoaisGuardados(armazenamento) {
  const mudou = [];
  if (migrarLista(armazenamento, ALUNOS_STORAGE_KEY, limparPerfilAluno)) mudou.push(ALUNOS_STORAGE_KEY);
  if (migrarLista(armazenamento, TREINADORES_STORAGE_KEY, limparPerfilProfessor)) mudou.push(TREINADORES_STORAGE_KEY);
  return mudou;
}
