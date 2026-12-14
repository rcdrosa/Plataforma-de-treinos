// Armadilha para provar, EXECUTANDO, que uma regra de negócio não toca o navegador.
// Enquanto ativa, ler localStorage, sessionStorage, window, document, indexedDB ou fetch no escopo global
// lança erro (e fica registrado em `acessos`, mesmo que o código engula o erro com try/catch).
// Uso:
//   const armadilha = armarNavegador();
//   try { funcaoDoModulo(...); } finally { armadilha.desarmar(); }
//   assert.deepEqual(armadilha.acessos, []);
const NOMES = ["localStorage", "sessionStorage", "window", "document", "indexedDB", "fetch"];

export function armarNavegador(nomes = NOMES) {
  const acessos = [];
  const originais = new Map();
  for (const nome of nomes) {
    originais.set(nome, Object.getOwnPropertyDescriptor(globalThis, nome));
    Object.defineProperty(globalThis, nome, {
      configurable: true,
      get() { acessos.push(nome); throw new Error(`regra de negócio acessou ${nome}`); },
      set() { acessos.push(nome); throw new Error(`regra de negócio gravou ${nome}`); },
    });
  }
  return {
    acessos,
    desarmar() {
      for (const [nome, descritor] of originais) {
        if (descritor) Object.defineProperty(globalThis, nome, descritor);
        else delete globalThis[nome];
      }
    },
  };
}
