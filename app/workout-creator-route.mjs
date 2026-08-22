export function workoutCreatorRoute(params, baseUrl) {
  const url = new URL(baseUrl);
  url.search = "";
  url.hash = "";
  url.searchParams.set("area", "criador-treino");
  url.searchParams.set("papel", params.role);
  if (params.profileId) url.searchParams.set("perfil-admin", params.profileId);
  if (params.workoutId) url.searchParams.set("treino", params.workoutId);
  url.searchParams.set("retorno-aba", "treinos");
  if (params.returnTier) url.searchParams.set("retorno-nivel", params.returnTier);
  return url.toString();
}

export function openWorkoutCreator(browser, params) {
  const url = workoutCreatorRoute(params, browser.location.href);
  browser.open(url, "_blank");
  return url;
}

export function editWorkoutInCurrentTab(browser, params) {
  const url = workoutCreatorRoute(params, browser.location.href);
  browser.location.assign(url);
  return url;
}

export function readWorkoutCreatorRoute(search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search);
  return {
    standalone: params.get("area") === "criador-treino",
    workoutId: params.get("treino"),
    returnTab: params.get("retorno-aba") === "treinos" ? "workouts" : null,
    returnTier: ["all", "escudeiro", "aventureiro", "lendario"].includes(params.get("retorno-nivel") || params.get("nivel")) ? params.get("retorno-nivel") || params.get("nivel") : "all",
  };
}

export function trainerReturnRoute(params, pathname) {
  const search = new URLSearchParams({ area: "treinador", aba: "treinos", papel: params.role });
  if (params.profileId) search.set("perfil-admin", params.profileId);
  if (params.returnTier) search.set("nivel", params.returnTier);
  return `${pathname}?${search.toString()}`;
}
