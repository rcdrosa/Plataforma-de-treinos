import { baseDoSite, escreverRota } from "../../app/rotas.mjs";

// Os parâmetros internos continuam os mesmos; o endereço sai no formato novo
// (/treinador/treinos/novo, /treinador/treinos/<id>/editar), ver src/app/rotas.mjs.
export function criadorTreinoRoute(params, baseUrl, base = baseDoSite()) {
  const search = new URLSearchParams();
  search.set("area", "criador-treino");
  search.set("papel", params.role);
  if (params.profileId) search.set("perfil-admin", params.profileId);
  if (params.workoutId) search.set("treino", params.workoutId);
  search.set("retorno-aba", "treinos");
  if (params.returnTier) search.set("retorno-nivel", params.returnTier);
  return new URL(escreverRota(search, base), baseUrl).toString();
}

export function openWorkoutCreator(browser, params) {
  const url = criadorTreinoRoute(params, browser.location.href);
  browser.open(url, "_blank");
  return url;
}

export function editTreinoInCurrentAba(browser, params) {
  const url = criadorTreinoRoute(params, browser.location.href);
  browser.location.assign(url);
  return url;
}

export function readCriadorTreinoRoute(search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search);
  return {
    standalone: params.get("area") === "criador-treino",
    workoutId: params.get("treino"),
    returnTab: params.get("retorno-aba") === "treinos" ? "workouts" : null,
    returnTier: ["all", "escudeiro", "aventureiro", "lendario"].includes(params.get("retorno-nivel") || params.get("nivel")) ? params.get("retorno-nivel") || params.get("nivel") : "all",
  };
}

export function treinadorReturnRoute(params, base = baseDoSite()) {
  const search = new URLSearchParams({ area: "treinador", aba: "treinos", papel: params.role });
  if (params.profileId) search.set("perfil-admin", params.profileId);
  if (params.returnTier) search.set("nivel", params.returnTier);
  return escreverRota(search, base);
}
