// Banco D1 de mentira, mas com SQLite de verdade (node:sqlite, já embutido no Node: sem dependência nova).
// Implementa só o que o drizzle e o db/ usam: prepare().bind().run/all/raw/first e batch().
import { DatabaseSync } from "node:sqlite";
import { register } from "node:module";

// Deixa o Node importar worker/*.ts e db/*.ts como estão: os imports locais não têm extensão (".ts" é implícito no bundler).
let registrado = false;
export function permitirImportarTs() {
  if (registrado) return;
  registrado = true;
  const gancho = `export async function resolve(specifier, context, next){
    try { return await next(specifier, context); }
    catch (erro) {
      if (!specifier.startsWith(".") && !specifier.startsWith("/")) throw erro;
      if (/\\.[cm]?[jt]s$/.test(specifier)) throw erro;
      const alvo = specifier === "." || specifier === ".." || specifier.endsWith("/") ? specifier.replace(/\\/?$/, "/") + "index.ts" : specifier + ".ts";
      return next(alvo, context);
    }
  }`;
  register(`data:text/javascript,${encodeURIComponent(gancho)}`, import.meta.url);
}

export function criarD1() {
  const sqlite = new DatabaseSync(":memory:");
  const chamadas = [];
  const preparar = (sql) => {
    let argumentos = [];
    const executar = (modo) => {
      chamadas.push({ sql, argumentos: [...argumentos], modo });
      const instrucao = sqlite.prepare(sql);
      if (modo === "raw") { instrucao.setReturnArrays(true); return instrucao.all(...argumentos); }
      if (modo === "all") return { results: instrucao.all(...argumentos), success: true, meta: {} };
      if (modo === "first") return instrucao.get(...argumentos) ?? null;
      const resultado = instrucao.run(...argumentos);
      return { results: [], success: true, meta: { changes: Number(resultado.changes), last_row_id: Number(resultado.lastInsertRowid) } };
    };
    const instrucao = {
      bind(...valores) { argumentos = valores; return instrucao; },
      run: async () => executar("run"),
      all: async () => executar("all"),
      raw: async () => executar("raw"),
      first: async () => executar("first"),
    };
    return instrucao;
  };
  const d1 = {
    prepare: preparar,
    batch: async (instrucoes) => { const saida = []; for (const instrucao of instrucoes) saida.push(await instrucao.run()); return saida; },
    exec: async (sql) => { sqlite.exec(sql); return { count: 1, duration: 0 }; },
  };
  return { d1, sqlite, chamadas };
}
