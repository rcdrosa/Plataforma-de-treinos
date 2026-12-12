// Lê o "texto do app": app/page.tsx mais todos os arquivos criados ao quebrar a página
// (lib/, hooks, telas e componentes extraídos). Vários testes conferem o código-fonte do app por
// expressão regular; com o código espalhado em vários arquivos, eles precisam enxergar o conjunto.
//
// A varredura é por diretório (não por lista fixa de arquivos novos): qualquer arquivo novo em
// uma dessas pastas entra automaticamente.
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

// Pastas varridas por inteiro.
const WHOLE_DIRECTORIES = ["lib", "app/hooks", "components/screens", "components/modals"];

// Pastas onde já existiam componentes antes da refatoração. Os arquivos antigos são lidos
// diretamente pelos testes que os afetam e ficam FORA do conjunto (para não duplicar texto);
// qualquer arquivo novo nelas entra.
const MIXED_DIRECTORIES = {
  "components/shared": ["GameAvatar.tsx"],
  "components/workout": ["TrainingCalendar.tsx"],
};

const SOURCE_EXTENSIONS = /\.(tsx|ts|mjs|mts)$/;

async function listFiles(relativeDirectory, excluded = []) {
  let entries;
  try {
    entries = await readdir(new URL(`${relativeDirectory}/`, root), { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await listFiles(relative, excluded));
    else if (SOURCE_EXTENSIONS.test(entry.name) && !excluded.includes(entry.name)) files.push(relative);
  }
  return files;
}

export async function appSourceFiles() {
  const files = ["app/page.tsx"];
  for (const directory of WHOLE_DIRECTORIES) files.push(...await listFiles(directory));
  for (const [directory, excluded] of Object.entries(MIXED_DIRECTORIES)) files.push(...await listFiles(directory, excluded));
  return files;
}

export async function readAppSource() {
  const parts = await Promise.all((await appSourceFiles()).map(file => readFile(new URL(file, root), "utf8")));
  return parts.join("\n");
}
