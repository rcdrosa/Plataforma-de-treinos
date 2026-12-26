// Planeta Terrinha, «lugares dos baús em lista privada» (M-20261225-02, item 3). Regras puras (sem navegador),
// testadas em tests/kids-baus.test.mjs.
// A lista REAL (lugar, charada e senha) fica só no banco (kids_lugares_reais, 009) e chega pela aba Baús, colada da
// planilha. Ela é embaralhada UMA vez, na importação (ordem 1..M); depois cada baú pega o próximo código: cada criança
// tem a posição dela (kids_praticantes.bau_pos) e anda pela lista; o k-ésimo baú de uma missão recebe
// lugares[(posicao + k) mod n]. A posição só anda quando o treino é concluído.
import { posicaoLida } from "./missao.mjs";

export const MAX_SENHA = 12;

/** O separador da colagem: tabulação (o que o Excel copia); sem ela, «;»; sem os dois, «,». */
function separadorDe(texto) {
  if (texto.includes("\t")) return "\t";
  if (texto.includes(";")) return ";";
  return ",";
}

/** Uma linha em campos, com aspas de CSV ("a, b" e "" dentro das aspas). */
function campos(linha, sep) {
  const out = [];
  let atual = "", aspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const c = linha[i];
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') { atual += '"'; i += 1; }
      else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"' && !atual.trim()) { aspas = true; atual = ""; }
    else if (c === sep) { out.push(atual); atual = ""; }
    else atual += c;
  }
  out.push(atual);
  return out;
}

/** O que está errado num lugar (ou null): falta lugar, charada ou senha; senha comprida ou com letra. */
export function erroDoLugar({ lugar, charada, senha }) {
  if (!String(lugar ?? "").trim()) return "falta o lugar.";
  if (!String(charada ?? "").trim()) return "falta a charada.";
  const s = String(senha ?? "").trim();
  if (!s) return "falta a senha.";
  if (s.length > MAX_SENHA) return `a senha tem mais de ${MAX_SENHA} caracteres.`;
  if (!/^[0-9]+$/.test(s)) return "a senha só pode ter números (o teclado do jogo só tem números).";
  return null;
}

/**
 * O texto colado da planilha (ou lido do .csv/.txt), na ordem lugar, charada, senha. A primeira linha com texto é
 * cabeçalho se a 1ª coluna tiver «lugar» e a última NÃO for só números (uma linha de lugar sempre tem a senha em
 * números: «Lugar do sofá | … | 12» é lugar, não cabeçalho). Com mais de 3 colunas, o meio inteiro é a charada (ela pode ter vírgula).
 * Devolve { linhas: [{ linha, lugar, charada, senha }], erros: [{ linha, mensagem }], avisos: [texto] }; `linha` é o
 * número da linha no texto colado. Senha repetida é aviso (não mostra a senha), não erro.
 */
export function lerPlanilhaDeLugares(texto) {
  const bruto = String(texto ?? "").replace(/^\uFEFF/, "");
  const sep = separadorDe(bruto);
  const linhas = [], erros = [];
  let primeira = true;
  bruto.split(/\r?\n/).forEach((t, i) => {
    if (!t.trim()) return;
    const f = campos(t, sep).map((x) => x.trim());
    while (f.length > 3 && f[f.length - 1] === "") f.pop(); // colunas vazias no fim (a seleção pegou uma a mais)
    if (primeira) { primeira = false; if (/lugar/i.test(f[0] ?? "") && !/^[0-9]+$/.test(f[f.length - 1] ?? "")) return; }
    const n = i + 1;
    const lugar = f[0] ?? "";
    const charada = f.length >= 3 ? f.slice(1, -1).join(sep === "\t" ? " " : `${sep} `).replace(/\s+/g, " ").trim() : (f[1] ?? "");
    const senha = f.length >= 3 ? f[f.length - 1] : "";
    const erro = erroDoLugar({ lugar, charada, senha });
    if (erro) erros.push({ linha: n, mensagem: `Linha ${n}: ${erro}` });
    else linhas.push({ linha: n, lugar, charada, senha });
  });
  const porSenha = new Map();
  for (const l of linhas) porSenha.set(l.senha, [...(porSenha.get(l.senha) || []), l.linha]);
  const avisos = [...porSenha.values()].filter((ns) => ns.length > 1)
    .map((ns) => `As linhas ${ns.slice(0, -1).join(", ")} e ${ns[ns.length - 1]} têm a mesma senha.`);
  return { linhas, erros, avisos };
}

/** Número inteiro de 0 a n-1 do gerador criptográfico, sem viés (rejeita a sobra). */
function sorteio(cripto) {
  const v = new Uint32Array(1);
  return (n) => {
    const limite = Math.floor(0x100000000 / n) * n;
    do cripto.getRandomValues(v); while (v[0] >= limite);
    return v[0] % n;
  };
}

/** Embaralha (Fisher-Yates com o gerador criptográfico, como sementeNova). Não muda a lista dada. */
export function embaralharLugares(lista, cripto = globalThis.crypto) {
  const a = [...lista];
  const s = sorteio(cripto);
  for (let i = a.length - 1; i > 0; i -= 1) { const j = s(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Os ids dos `baus` lugares a partir da posição (voltando ao começo depois do fim). */
export function codigosDosBaus(posicao, baus, lugares) {
  const n = Array.isArray(lugares) ? lugares.length : 0;
  if (!n) return [];
  const p = posicaoLida(posicao);
  return Array.from({ length: Math.max(0, Math.floor(Number(baus)) || 0) }, (_, k) => String(lugares[(p + k) % n].id));
}

/**
 * Na mesma rodada do «Quem vai jogar agora?»: se os códigos desta criança repetem os de quem já foi montado
 * (`usados`), anda a posição DESTA RODADA até não repetir. Se a lista não dá (curta demais), aceita repetir e fica
 * onde estava. A posição gravada da criança não muda aqui.
 */
export function posicaoSemRepetir({ posicao, baus, lugares, usados }) {
  const n = Array.isArray(lugares) ? lugares.length : 0;
  const p0 = posicaoLida(posicao);
  if (!n || !(Number(baus) > 0)) return p0;
  const tomados = new Set(usados || []);
  for (let d = 0; d < n; d += 1) {
    if (!codigosDosBaus(p0 + d, baus, lugares).some((id) => tomados.has(id))) return p0 + d;
  }
  return p0;
}

/** Os ids dos lugares dos baús de uma sessão (os que já estão na rodada). */
export function idsDosBaus(sessao) {
  return (sessao?.missao?.paradas || []).filter((p) => p.tipo === "bau" && p.lugarReal).map((p) => String(p.lugarReal));
}

/** A posição depois de CONCLUIR o treino: a usada + o número de baús. Partida de antes deste lote (sem a usada): null. */
export function posicaoDepoisDoTreino(sessao) {
  const m = sessao?.missao;
  if (!m || typeof m.posicaoBaus !== "number" || !Number.isFinite(m.posicaoBaus)) return null;
  return posicaoLida(m.posicaoBaus) + Math.max(0, Math.floor(Number(m.baus)) || 0);
}
