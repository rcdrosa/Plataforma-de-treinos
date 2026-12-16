export const ALUNOS_STORAGE_KEY: "terra-alunos";
export function limparPerfilAluno<T>(perfil: T): T & { avatarVariant: "a" | "b" };
export function limparPerfilProfessor<T>(perfil: T): T;
export function migrarDadosPessoaisGuardados(armazenamento: { getItem(chave: string): string | null; setItem(chave: string, valor: string): void }): string[];
