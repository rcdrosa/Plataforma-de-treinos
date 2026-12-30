type ArmazenamentoTexto = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };
type Ancora = { activationWorkoutEntryId: string; activationCivilDate: string };
export function reancorarAtivacaoConquistas(
  storage: ArmazenamentoTexto,
  alunoId: string,
  entradaId: string | null,
  opcoes?: { gravar?: boolean; now?: () => string },
):
  | { aplicavel: false; motivo: "ativacao-ilegivel" | "sem-ativacao" | "historico-ilegivel" | "ancora-presente" | "sem-conclusao" | "entrada-nao-e-a-mais-antiga" | "data-invalida"; maisAntiga?: { id: string; date: string | null } }
  | { aplicavel: true; gravou: boolean; antes: Ancora; depois: Ancora; ativacao: Ancora & { schemaVersion: number; practitionerId: string; createdAt: string; reanchoredFrom: Ancora & { createdAt: string } } };
