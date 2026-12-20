// Jogo Kids: os arquivos do jogo (imagens e músicas). NUNCA ficam no repositório (ele é público):
//   - com a nuvem: depósito PRIVADO "kids" do Supabase, pasta v1/, baixados com a sessão da equipe;
//   - no modo local (npm run dev sem nuvem): uma pasta FORA do repositório, indicada em .env.local
//     (TERRA_KIDS_ARQUIVOS); o servidor de desenvolvimento a serve em /__kids-arquivos/ (só no dev, nunca no build).
// Cada arquivo baixado vira um endereço blob: (só existe na memória desta aba).
import { ARQUIVOS_OBRIGATORIOS } from "./config/temporada-1.mjs";

export const PASTA_DEPOSITO = "v1";
export const DEPOSITO = "kids";
export const CAMINHO_LOCAL = "/__kids-arquivos";

/** Nome aceitável de arquivo do jogo: minúsculas, números, _ e -, com extensão de imagem ou música. */
export function nomeDeArquivoValido(nome) {
  return typeof nome === "string" && /^[a-z0-9][a-z0-9_-]{0,80}\.(png|webp|jpe?g|mp3)$/.test(nome);
}

/** Tipo (content-type) pelo nome. */
export function tipoDoArquivo(nome) {
  if (/\.png$/.test(nome)) return "image/png";
  if (/\.webp$/.test(nome)) return "image/webp";
  if (/\.jpe?g$/.test(nome)) return "image/jpeg";
  if (/\.mp3$/.test(nome)) return "audio/mpeg";
  return null;
}

/** Arquivos que existem no depósito mas o jogo não usa (cenários na resolução original e a máscara antiga). */
export function arquivoNaoUsado(nome) {
  return /^(vila|gelo|floresta|deserto|pantano)\.png$/.test(nome) || nome === "vila_walk.png";
}

/**
 * Plano da carga: a partir da lista do depósito ([{ nome, tamanho }]), o que baixar e o que falta.
 * Devolve { baixar: [{nome, tamanho}], faltamObrigatorios: [nome], totalBytes }.
 */
export function planoDeCarga(lista, obrigatorios = ARQUIVOS_OBRIGATORIOS) {
  const vistos = new Map();
  for (const item of lista || []) {
    if (!item || !nomeDeArquivoValido(item.nome) || arquivoNaoUsado(item.nome)) continue;
    vistos.set(item.nome, { nome: item.nome, tamanho: Number(item.tamanho) || 0 });
  }
  const baixar = [...vistos.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  const faltamObrigatorios = obrigatorios.filter((n) => !vistos.has(n));
  return { baixar, faltamObrigatorios, totalBytes: baixar.reduce((s, a) => s + a.tamanho, 0) };
}

/**
 * Baixa tudo do plano com a `fonte` ({ listar(), baixar(nome) -> Promise<Blob> }), avisando o progresso
 * (aoProgresso({ feitos, total, nome })). Quatro downloads de cada vez. Falha de um obrigatório rejeita com
 * { tipo: "falta", nomes } ou { tipo: "rede", mensagem }; falha de opcional só deixa o arquivo de fora.
 * Devolve Map nome -> Blob.
 */
export async function baixarArquivos(fonte, aoProgresso = () => {}, obrigatorios = ARQUIVOS_OBRIGATORIOS) {
  let lista;
  try { lista = await fonte.listar(); }
  catch (erro) { throw { tipo: "rede", mensagem: mensagemDe(erro) }; }
  const plano = planoDeCarga(lista, obrigatorios);
  if (plano.faltamObrigatorios.length) throw { tipo: "falta", nomes: plano.faltamObrigatorios };
  const blobs = new Map();
  let feitos = 0, i = 0;
  const total = plano.baixar.length;
  aoProgresso({ feitos, total, nome: "" });
  async function trabalhador() {
    while (i < plano.baixar.length) {
      const item = plano.baixar[i++];
      try {
        const blob = await fonte.baixar(item.nome);
        if (blob) blobs.set(item.nome, blob);
        else if (obrigatorios.includes(item.nome)) throw new Error(`não veio: ${item.nome}`);
      } catch (erro) {
        if (obrigatorios.includes(item.nome)) throw { tipo: "rede", mensagem: `${item.nome}: ${mensagemDe(erro)}` };
      }
      feitos += 1; aoProgresso({ feitos, total, nome: item.nome });
    }
  }
  await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
  return blobs;
}

function mensagemDe(erro) {
  return String(erro?.message || erro || "erro desconhecido").slice(0, 200);
}

/** Fonte do depósito privado do Supabase (com a sessão da equipe já aberta). */
export function fonteSupabase(supabase) {
  return {
    async listar() {
      const { data, error } = await supabase.storage.from(DEPOSITO).list(PASTA_DEPOSITO, { limit: 1000, sortBy: { column: "name", order: "asc" } });
      if (error) throw error;
      return (data || []).filter((o) => o && o.name && o.id !== null).map((o) => ({ nome: o.name, tamanho: o.metadata?.size ?? 0 }));
    },
    async baixar(nome) {
      const { data, error } = await supabase.storage.from(DEPOSITO).download(`${PASTA_DEPOSITO}/${nome}`);
      if (error) throw error;
      return data;
    },
  };
}

/** Fonte local (modo sem nuvem): o servidor de desenvolvimento serve a pasta de .env.local. */
export function fonteLocal(base = "", buscar = (u) => fetch(u)) {
  const raiz = `${String(base || "").replace(/\/+$/, "")}${CAMINHO_LOCAL}`;
  return {
    async listar() {
      const r = await buscar(`${raiz}/lista.json`);
      if (!r.ok) throw new Error(r.status === 404 ? "pasta local não configurada (TERRA_KIDS_ARQUIVOS no .env.local)" : `HTTP ${r.status}`);
      return r.json();
    },
    async baixar(nome) {
      const r = await buscar(`${raiz}/${encodeURIComponent(nome)}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.blob();
    },
  };
}

/**
 * Biblioteca dos arquivos baixados: endereços blob:, imagens decodificadas sob demanda (o cenário reampliado
 * é grande: só fica na memória o da cena atual) e os bytes das músicas.
 */
export function criarBiblioteca(blobs) {
  const urls = new Map();
  const imagens = new Map();
  const url = (nome) => {
    if (!blobs.has(nome)) return null;
    if (!urls.has(nome)) urls.set(nome, URL.createObjectURL(blobs.get(nome)));
    return urls.get(nome);
  };
  return {
    tem: (nome) => blobs.has(nome),
    url,
    imagem(nome) {
      if (!blobs.has(nome)) return Promise.resolve(null);
      if (!imagens.has(nome)) {
        imagens.set(nome, new Promise((resolve) => {
          const im = new Image();
          im.onload = () => resolve(im);
          im.onerror = () => resolve(null);
          im.src = url(nome);
        }));
      }
      return imagens.get(nome);
    },
    esquecer(nome) { imagens.delete(nome); },
    async bytes(nome) { return blobs.has(nome) ? blobs.get(nome).arrayBuffer() : null; },
    liberar() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); imagens.clear(); },
  };
}
