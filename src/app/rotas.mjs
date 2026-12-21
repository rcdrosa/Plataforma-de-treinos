// Rotas em português (Etapa 4 da renomeação).
//
// O app continua lendo, por dentro, os mesmos parâmetros de sempre (papel, area, aba, perfil,
// perfil-admin, treino, retorno-nivel, consulta-*…). Este módulo só traduz:
//   endereço novo (/aluno/ana, /treinador/treinos…)  ->  parâmetros internos   (lerRota)
//   parâmetros internos                              ->  endereço novo          (escreverRota)
// Assim os links antigos (?papel=guild-master, ?area=treinador, ?perfil=…) continuam abrindo o
// mesmo destino e são trocados pelo endereço novo com history.replaceState (canonicalizarEndereco).
//
// Rotas:
//   /                                        seleção de perfil
//   /aluno/:id[/perfil|/treino-de-hoje|/registros|/conquistas]
//   /aluno?nome=<nome>                       link antigo só com o nome (?praticante=)
//   /entrar/administrador                    PIN do administrador (antes ?papel=guild-master)
//   /entrar/treinador/:id                    PIN de um treinador (antes ?papel=counselor&perfil-admin=)
//   /treinador[/acompanhamento|/treinos|/exercicios|/treinadores|/alunos|/conquistas|/avatares|/seguranca-dados]
//       ?perfil=administrador | ?perfil=<id do treinador>
//   /treinador/treinos/novo, /treinador/treinos/:id/editar  (criador de treino)
//   /treinador/alunos/:id/consulta?chave=<nonce>[&registro=<id>]  (consulta do administrador)
//   /administracao                           reservado (hoje cai na seleção de perfil)
// Rota desconhecida -> seleção de perfil.

import { propriaDe } from "../compartilhado/utilitarios/propriedade-propria.mjs";

export const ABAS_TREINADOR = Object.freeze({
  acompanhamento: "tracking",
  treinos: "workouts",
  exercicios: "exercises",
  treinadores: "teachers",
  alunos: "practitioners",
  conquistas: "achievements",
  avatares: "avatars",
  "seguranca-dados": "security",
});

export const ABAS_ALUNO = Object.freeze({
  perfil: "profile",
  "treino-de-hoje": "training",
  registros: "history",
  conquistas: "achievements",
});

// Valor gravado do nível (não muda: é dado salvo) <-> palavra usada no endereço.
const NIVEL_NO_ENDERECO = Object.freeze({ escudeiro: "iniciante", aventureiro: "intermediario", lendario: "avancado", all: "todos" });
const NIVEL_GRAVADO = Object.freeze(Object.fromEntries(Object.entries(NIVEL_NO_ENDERECO).map(([gravado, endereco]) => [endereco, gravado])));

const PERFIL_ADMINISTRADOR = "administrador";

const nivelGravado = (valor) => propriaDe(NIVEL_GRAVADO, valor) || valor;
const nivelNoEndereco = (valor) => propriaDe(NIVEL_NO_ENDERECO, valor) || valor;
const segmento = (valor) => encodeURIComponent(valor);
const lerSegmento = (valor) => { try { return decodeURIComponent(valor); } catch { return valor; } };

/** Subcaminho do site (GitHub Pages: "/Plataforma-de-treinos"; fora dele: ""). */
export function baseDoSite() {
  try {
    return normalizarBase(process.env.NEXT_PUBLIC_TERRA_BASE_PATH || "");
  } catch {
    return ""; // no navegador sem a variável embutida, `process` nem existe
  }
}

/**
 * Item 6.2: endereço (só o caminho) com a aba do painel do treinador trocada, para o F5 manter a aba atual.
 * `abaInterna` é o nome interno (tracking, workouts, exercises…). Só age no painel (/treinador ou /treinador/<aba>):
 * criador de treino, consulta, aluno e raiz devolvem null (nada a escrever), e aba desconhecida também.
 */
export function enderecoComAba(pathname, abaInterna, base = "") {
  const caminhoDaAba = Object.keys(ABAS_TREINADOR).find((chave) => ABAS_TREINADOR[chave] === abaInterna);
  if (!caminhoDaAba) return null;
  const partes = caminhoRelativo(pathname, base);
  if (partes[0] !== "treinador" || partes.length > 2 || (partes[1] && !propriaDe(ABAS_TREINADOR, partes[1]))) return null;
  return `${normalizarBase(base)}/treinador/${caminhoDaAba}`;
}

export function normalizarBase(base) {
  const limpo = String(base || "").trim().replace(/\/+$/, "");
  return limpo && !limpo.startsWith("/") ? `/${limpo}` : limpo;
}

function caminhoRelativo(pathname, base) {
  const prefixo = normalizarBase(base);
  let caminho = String(pathname || "/");
  if (prefixo && (caminho === prefixo || caminho.startsWith(`${prefixo}/`))) caminho = caminho.slice(prefixo.length);
  caminho = caminho.replace(/\/index\.html$/, "/").replace(/\/404\.html$/, "/");
  return caminho.split("/").filter(Boolean).map(lerSegmento);
}

function aplicarPerfilAdministrativo(interno, perfil) {
  if (!perfil) return;
  if (perfil === PERFIL_ADMINISTRADOR) interno.set("papel", "guild-master");
  else { interno.set("papel", "counselor"); interno.set("perfil-admin", perfil); }
}

/** Endereço (novo ou antigo) -> URLSearchParams internos, no formato que o app sempre leu. */
export function lerRota(pathname, search, base = "") {
  const consulta = new URLSearchParams(search || "");
  const partes = caminhoRelativo(pathname, base);
  const interno = new URLSearchParams();
  const resto = new URLSearchParams(consulta);
  const usar = (nome) => { const valor = resto.get(nome); resto.delete(nome); return valor; };
  const [primeira, segunda, terceira, quarta, ...sobra] = partes;

  if (primeira === "aluno" && partes.length <= 3) {
    if (segunda) interno.set("perfil", segunda);
    else { const nome = usar("nome"); if (nome) interno.set("praticante", nome); }
    if (terceira && propriaDe(ABAS_ALUNO, terceira)) interno.set("aba-aluno", propriaDe(ABAS_ALUNO, terceira));
    const registro = usar("registro"); if (registro) interno.set("registro", registro);
  } else if (primeira === "entrar" && segunda === "administrador" && partes.length === 2) {
    interno.set("papel", "guild-master");
  } else if (primeira === "entrar" && segunda === "treinador" && terceira && partes.length === 3) {
    interno.set("papel", "counselor"); interno.set("perfil-admin", terceira);
  } else if (primeira === "treinador" && segunda === "treinos" && (terceira === "novo" && !quarta || terceira && quarta === "editar" && !sobra.length)) {
    interno.set("area", "criador-treino");
    aplicarPerfilAdministrativo(interno, usar("perfil"));
    if (terceira !== "novo") interno.set("treino", terceira);
    interno.set("retorno-aba", "treinos");
    const retorno = usar("retorno-nivel"); if (retorno) interno.set("retorno-nivel", nivelGravado(retorno));
  } else if (primeira === "treinador" && segunda === "alunos" && terceira && quarta === "consulta" && !sobra.length) {
    interno.set("papel", "guild-master");
    interno.set("consulta-perfil", terceira);
    const chave = usar("chave"); if (chave) interno.set("consulta-chave", chave);
    const registro = usar("registro"); if (registro) interno.set("consulta-registro", registro);
    usar("perfil");
  } else if (primeira === "treinador" && partes.length <= 2 && (!segunda || propriaDe(ABAS_TREINADOR, segunda))) {
    interno.set("area", "treinador");
    aplicarPerfilAdministrativo(interno, usar("perfil"));
    if (segunda) interno.set("aba", segunda);
    const nivel = usar("nivel"); if (nivel) interno.set("nivel", nivelGravado(nivel));
  } else if (partes.length === 0) {
    // raiz: pode trazer um link antigo (?papel=…, ?area=…, ?perfil=…). Ele vale como está.
    for (const [nome, valor] of consulta) interno.append(nome, nome === "nivel" || nome === "retorno-nivel" ? nivelGravado(valor) : valor);
    return interno;
  } else {
    return interno; // rota desconhecida (e /administracao, reservada): seleção de perfil
  }
  for (const [nome, valor] of resto) if (!interno.has(nome)) interno.append(nome, valor);
  return interno;
}

function perfilAdministrativo(interno) {
  const papel = interno.get("papel");
  if (papel === "guild-master") return PERFIL_ADMINISTRADOR;
  if (papel === "counselor") return interno.get("perfil-admin") || "";
  return "";
}

/** Parâmetros internos -> endereço novo (caminho + consulta), já com a base do Pages. */
export function escreverRota(parametros, base = "") {
  const interno = parametros instanceof URLSearchParams ? parametros : new URLSearchParams(parametros || {});
  const prefixo = normalizarBase(base);
  const consulta = new URLSearchParams();
  const area = interno.get("area");
  const papel = interno.get("papel");
  let caminho = "/";
  let consumidos = [];

  if (area === "criador-treino") {
    const treino = interno.get("treino");
    caminho = treino ? `/treinador/treinos/${segmento(treino)}/editar` : "/treinador/treinos/novo";
    const perfil = perfilAdministrativo(interno); if (perfil) consulta.set("perfil", perfil);
    const retorno = interno.get("retorno-nivel") || interno.get("nivel"); if (retorno) consulta.set("retorno-nivel", nivelNoEndereco(retorno));
    consumidos = ["area", "papel", "perfil-admin", "treino", "retorno-aba", "retorno-nivel", "nivel"];
  } else if (interno.get("consulta-perfil")) {
    caminho = `/treinador/alunos/${segmento(interno.get("consulta-perfil"))}/consulta`;
    const chave = interno.get("consulta-chave"); if (chave) consulta.set("chave", chave);
    const registro = interno.get("consulta-registro"); if (registro) consulta.set("registro", registro);
    consumidos = ["papel", "consulta-perfil", "consulta-chave", "consulta-registro"];
  } else if (area === "treinador") {
    const aba = interno.get("aba");
    caminho = aba && propriaDe(ABAS_TREINADOR, aba) ? `/treinador/${aba}` : "/treinador";
    const perfil = perfilAdministrativo(interno); if (perfil) consulta.set("perfil", perfil);
    const nivel = interno.get("nivel"); if (nivel) consulta.set("nivel", nivelNoEndereco(nivel));
    consumidos = ["area", "aba", "papel", "perfil-admin", "nivel"];
  } else if (papel === "guild-master" || papel === "counselor" && interno.get("perfil-admin")) {
    caminho = papel === "guild-master" ? "/entrar/administrador" : `/entrar/treinador/${segmento(interno.get("perfil-admin"))}`;
    consumidos = ["papel", "perfil-admin"];
  } else if (!papel && (interno.get("perfil") || interno.get("praticante"))) {
    const id = interno.get("perfil");
    const abaAluno = Object.entries(ABAS_ALUNO).find(([, valor]) => valor === interno.get("aba-aluno"))?.[0];
    const sub = interno.get("registro") ? "registros" : abaAluno;
    caminho = id ? `/aluno/${segmento(id)}${sub ? `/${sub}` : ""}` : "/aluno";
    if (!id) consulta.set("nome", interno.get("praticante"));
    const registro = interno.get("registro"); if (registro) consulta.set("registro", registro);
    consumidos = ["perfil", "praticante", "aba-aluno", "registro"];
  }
  // o que não tem lugar no caminho continua na consulta (na raiz, tudo continua como veio)
  for (const [nome, valor] of interno) if (!consumidos.includes(nome)) consulta.append(nome, valor);
  const texto = consulta.toString();
  return `${prefixo}${caminho}${texto ? `?${texto}` : ""}`;
}

/** Endereço atual -> endereço novo equivalente, ou null se já estiver no formato novo. */
export function enderecoCanonico(pathname, search, base = "") {
  const interno = lerRota(pathname, search, base);
  const novo = escreverRota(interno, base);
  const prefixo = normalizarBase(base);
  const caminho = !pathname || pathname === prefixo ? `${prefixo}/` : pathname;
  const atual = `${caminho}${search || ""}`;
  return novo === atual ? null : novo;
}

/** Troca, sem recarregar e sem criar entrada no histórico, um link antigo pelo endereço novo. */
export function canonicalizarEndereco(janela, base = "") {
  const novo = enderecoCanonico(janela.location.pathname, janela.location.search, base);
  if (novo) janela.history.replaceState(janela.history.state, "", `${novo}${janela.location.hash || ""}`);
  return novo;
}
