// Jogo Kids: envio dos arquivos do jogo para o depósito PRIVADO "kids" (pasta v1/) e conferência pela lista.
// Usado só pelo scripts/enviar-kids.mjs (linha de comando, com o login da equipe e a chave publicável).
// Sem acesso a disco aqui: o script lê a pasta e passa { nome, tamanho, ler() } de cada arquivo.
import { arquivoNaoUsado, DEPOSITO, nomeDeArquivoValido, PASTA_DEPOSITO, tipoDoArquivo } from "./arquivos-kids.mjs";

export const LIMITE_ARQUIVO = 20 * 1024 * 1024; // o mesmo do depósito (supabase/migrations/005_kids.sql)

/**
 * Separa o que vai, o que fica de fora de propósito (o jogo não usa) e o que não pode ir (nome estranho,
 * grande demais). `itens`: [{ nome, tamanho }].
 */
export function separarArquivos(itens) {
  const enviar = [], ignorados = [], recusados = [];
  for (const item of itens || []) {
    const nome = String(item?.nome ?? "");
    if (!nomeDeArquivoValido(nome)) { recusados.push({ nome, motivo: "nome fora do padrão (minúsculas, números, _ e -; .png .webp .jpg .mp3)" }); continue; }
    if (arquivoNaoUsado(nome)) { ignorados.push(nome); continue; }
    if (!(Number(item.tamanho) > 0)) { recusados.push({ nome, motivo: "arquivo vazio" }); continue; }
    if (Number(item.tamanho) > LIMITE_ARQUIVO) { recusados.push({ nome, motivo: "maior que 20 MB (limite do depósito)" }); continue; }
    enviar.push(item);
  }
  enviar.sort((a, b) => a.nome.localeCompare(b.nome));
  return { enviar, ignorados: ignorados.sort(), recusados };
}

/** Envia um por um (substitui o que já existe), com o tipo certo. Devolve { enviados, falhas }. */
export async function enviarArquivos(supabase, arquivos, aoProgresso = () => {}) {
  const enviados = [], falhas = [];
  for (const [i, a] of arquivos.entries()) {
    try {
      const corpo = await a.ler();
      const { error } = await supabase.storage.from(DEPOSITO).upload(`${PASTA_DEPOSITO}/${a.nome}`, corpo, { upsert: true, contentType: tipoDoArquivo(a.nome), cacheControl: "3600" });
      if (error) falhas.push({ nome: a.nome, motivo: error.message || String(error) });
      else enviados.push(a.nome);
    } catch (erro) {
      falhas.push({ nome: a.nome, motivo: String(erro?.message || erro) });
    }
    aoProgresso({ feitos: i + 1, total: arquivos.length, nome: a.nome });
  }
  return { enviados, falhas };
}

/** Confere pela lista do depósito: cada arquivo enviado está lá com o mesmo tamanho. */
export async function conferirEnvio(supabase, arquivos) {
  const { data, error } = await supabase.storage.from(DEPOSITO).list(PASTA_DEPOSITO, { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) return { ok: false, erro: error.message || String(error), faltando: arquivos.map((a) => a.nome), tamanhoErrado: [] };
  const noDeposito = new Map((data || []).map((o) => [o.name, Number(o.metadata?.size)]));
  const faltando = [], tamanhoErrado = [];
  for (const a of arquivos) {
    if (!noDeposito.has(a.nome)) faltando.push(a.nome);
    else if (noDeposito.get(a.nome) !== Number(a.tamanho)) tamanhoErrado.push({ nome: a.nome, esperado: Number(a.tamanho), noDeposito: noDeposito.get(a.nome) });
  }
  return { ok: !faltando.length && !tamanhoErrado.length, faltando, tamanhoErrado, totalNoDeposito: noDeposito.size };
}
