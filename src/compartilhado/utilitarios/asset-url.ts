// Endereço de uma imagem do site na hora de EXIBIR (<img>, <Image>).
// No GitHub Pages o site mora em /Plataforma-de-treinos/, então "/avatars/x.png" precisa virar
// "/Plataforma-de-treinos/avatars/x.png". Fora do Pages devolve o caminho igual.
// Nunca use para gravar: os dados salvos continuam com o caminho original ("/avatars/x.png").
function basePath(): string {
  try {
    return process.env.NEXT_PUBLIC_TERRA_BASE_PATH || "";
  } catch {
    return ""; // no navegador sem a variável embutida, `process` nem existe
  }
}

export function assetUrl(path: string): string;
export function assetUrl(path: string | undefined | null): string | undefined;
export function assetUrl(path: string | undefined | null) {
  const base = basePath();
  if (!base || typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path === base || path.startsWith(`${base}/`)) return path ?? undefined;
  return `${base}${path}`;
}
