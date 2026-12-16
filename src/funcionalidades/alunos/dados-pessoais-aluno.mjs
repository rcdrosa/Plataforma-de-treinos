// Dados pessoais do perfil do aluno (LGPD, Parte A do lote regras-ricardo-lgpd).
// O perfil guarda só o necessário: nome e a escolha de avatar (avatarVariant "a" = Avatar 1, "b" = Avatar 2).
// Esta função é a regra única que limpa um perfil vindo de qualquer lugar (navegador, nuvem, backup antigo).
import { normalizarVarianteAvatar } from "../gamificacao/catalogo-avatares.mjs";

// A2: o gênero (avatarGender) vira avatarVariant (female -> a, male -> b; Cunhã sempre a; sem nada -> a)
// e deixa de existir no perfil. Não muda nenhum outro campo. Idempotente.
export function limparPerfilAluno(perfil) {
  if (!perfil || typeof perfil !== "object" || Array.isArray(perfil)) return perfil;
  const limpo = { ...perfil, avatarVariant: normalizarVarianteAvatar(perfil) };
  delete limpo.avatarGender;
  return limpo;
}
