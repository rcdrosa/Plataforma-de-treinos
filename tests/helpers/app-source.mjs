// Lê o "texto do app": a página, o controlador, as telas, as janelas e os utilitários, concatenados
// numa ordem fixa. Vários testes conferem o código-fonte do app por expressão regular; com o código
// espalhado em vários arquivos, eles precisam enxergar o conjunto.
//
// Etapa 5 da renomeação: os arquivos foram para src/ (por funcionalidade). A lista DENTRO é a mesma
// de antes, na MESMA ORDEM (lib/, componentes compartilhados e de treino, hooks, telas, painel do
// treinador, nuvem, janelas e, por último, a página), só com os caminhos novos. Testes que conferem
// ORDEM e CONTAGEM de trechos dependem disso: não reordene.
//
// Todo arquivo .ts/.tsx em src/ precisa estar em DENTRO ou em FORA. Um arquivo novo que não esteja em
// nenhuma das duas faz readAppSource() falhar com a lista do que falta classificar. Os .mjs/.d.mts
// (regras de negócio) ficam sempre FORA: os testes que os conferem leem cada arquivo diretamente.
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

export const DENTRO = Object.freeze([
  // antes em lib/
  "src/compartilhado/armazenamento/app-storage.ts",
  "src/compartilhado/utilitarios/asset-url.ts",
  "src/funcionalidades/nuvem/cliente-sincronizacao.ts",
  "src/compartilhado/utilitarios/normalizadores.ts",
  "src/compartilhado/armazenamento/dados-iniciais.ts",
  "src/compartilhado/armazenamento/armazenamento.ts",
  "src/funcionalidades/nuvem/cliente-supabase.ts",
  "src/compartilhado/tipos/tipos-estado.ts",
  "src/compartilhado/utilitarios/utilitarios.ts",
  // antes em components/shared e components/workout (menos GameAvatar e TrainingCalendar)
  "src/funcionalidades/gamificacao/componentes/FamiliaConquistaChoice.tsx",
  "src/funcionalidades/exercicios/componentes/ExercicioListHeading.tsx",
  "src/compartilhado/ui/MoreMenu.tsx",
  "src/funcionalidades/exercicios/componentes/ExercicioAutocomplete.tsx",
  "src/funcionalidades/treinos/componentes/PrescricaoExercicioEditor.tsx",
  "src/funcionalidades/treinos/componentes/HistoricoCargasTreinosStrip.tsx",
  // antes em app/hooks
  "src/app/hooks/use-app-controller.tsx",
  "src/funcionalidades/treinadores/use-gestao-treinadores.tsx",
  // antes em components/screens
  "src/app/telas/AccessDeniedTela.tsx",
  "src/app/telas/AccessLoadingTela.tsx",
  "src/app/telas/AppTopBar.tsx",
  "src/funcionalidades/alunos/componentes/TelaTreinoConcluido.tsx",
  "src/app/telas/TelaSelecaoPerfil.tsx",
  "src/app/telas/PinTela.tsx",
  "src/funcionalidades/alunos/componentes/PainelPersonagemAluno.tsx",
  "src/funcionalidades/alunos/componentes/AbaPerfilAluno.tsx",
  "src/funcionalidades/alunos/componentes/TelaAluno.tsx",
  "src/funcionalidades/alunos/componentes/AbaTreinoAluno.tsx",
  "src/funcionalidades/treinos/componentes/TelaCriadorTreino.tsx",
  "src/funcionalidades/treinos/componentes/TreinoEditLoadingTela.tsx",
  // antes em components/trainer
  "src/funcionalidades/treinadores/componentes/AbaConquistasTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/AbaExerciciosTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/PainelTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/AbaAlunosTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/TreinadorSecurityAba.tsx",
  "src/funcionalidades/treinadores/componentes/AbaTreinadoresTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/AbaAcompanhamentoTreinador.tsx",
  "src/funcionalidades/treinadores/componentes/AbaTreinosTreinador.tsx",
  // antes em components/cloud
  "src/funcionalidades/nuvem/componentes/CloudGate.tsx",
  "src/funcionalidades/nuvem/componentes/CloudPainel.tsx",
  "src/funcionalidades/nuvem/componentes/SlowLoadingActions.tsx",
  // antes em components/modals
  "src/funcionalidades/exercicios/componentes/AdminExercicioEditModal.tsx",
  "src/funcionalidades/treinos/componentes/ExercicioEditModal.tsx",
  "src/funcionalidades/exercicios/componentes/ExercicioPermanentDeleteModal.tsx",
  "src/funcionalidades/exercicios/componentes/RemocaoExercicioModal.tsx",
  "src/funcionalidades/treinos/componentes/HistoricoDeleteModal.tsx",
  "src/funcionalidades/alunos/componentes/NewAlunoModal.tsx",
  "src/funcionalidades/alunos/componentes/AlunoPinModal.tsx",
  "src/funcionalidades/alunos/componentes/RemocaoAlunoModal.tsx",
  "src/funcionalidades/treinos/componentes/PrescricaoConfirmationModal.tsx",
  "src/funcionalidades/treinadores/componentes/TreinadorActionModal.tsx",
  "src/funcionalidades/treinos/componentes/ConclusaoTreinoConfirmationModal.tsx",
  "src/funcionalidades/treinos/componentes/CriadorTreinoExitModal.tsx",
  "src/funcionalidades/treinos/componentes/TreinoPermanentDeleteModal.tsx",
  "src/funcionalidades/treinos/componentes/TreinoPreviewModal.tsx",
  "src/funcionalidades/treinos/componentes/RemocaoTreinoModal.tsx",
  // a página que coordena, por último
  "src/app/page.tsx",
]);

// Arquivos .ts/.tsx que ficam fora do conjunto (já ficavam antes da Etapa 5): os testes que os afetam
// os leem diretamente.
export const FORA = Object.freeze([
  "src/app/layout.tsx",
  "src/compartilhado/tipos/index.ts",
  "src/compartilhado/ui/PinFields.tsx",
  "src/funcionalidades/acompanhamento/componentes/AcompanhamentoAluno.tsx",
  "src/funcionalidades/acompanhamento/componentes/AdministradorReadOnlyConsulta.tsx",
  "src/funcionalidades/acompanhamento/componentes/CalendarioConclusaoAdministrador.tsx",
  "src/funcionalidades/acompanhamento/componentes/CalendarioTreinos.tsx",
  "src/funcionalidades/acompanhamento/componentes/FrequenciaAnualAluno.tsx",
  "src/funcionalidades/alunos/componentes/DemoAlunoControl.tsx",
  "src/funcionalidades/backup/componentes/DataSecurityBackup.tsx",
  "src/funcionalidades/exercicios/componentes/HistoricoCargas.tsx",
  "src/funcionalidades/gamificacao/componentes/AlunoEarnedEmblemas.tsx",
  "src/funcionalidades/gamificacao/componentes/AvatarBiblioteca.tsx",
  "src/funcionalidades/gamificacao/componentes/BibliotecaConquistasAdministrador.tsx",
  "src/funcionalidades/gamificacao/componentes/BibliotecaConquistasEspecial.tsx",
  "src/funcionalidades/gamificacao/componentes/ConquistaEspecialBlobImage.tsx",
  "src/funcionalidades/gamificacao/componentes/EmblemaConquista.tsx",
  "src/funcionalidades/gamificacao/componentes/EquipeAvatarSelector.tsx",
  "src/funcionalidades/gamificacao/componentes/GaleriaConquistasAlunos.tsx",
  "src/funcionalidades/gamificacao/componentes/GameAvatar.tsx",
  "src/funcionalidades/gamificacao/componentes/NotificacaoConquistaDialog.tsx",
  "src/funcionalidades/treinos/componentes/HistoricoTreinosAlunos.tsx",
]);

const SOURCE_EXTENSIONS = /\.(tsx|ts|mjs|mts)$/;
const REGRA_DE_NEGOCIO = /\.(mjs|d\.mts)$/;

async function listFiles(relativeDirectory) {
  const entries = await readdir(new URL(`${relativeDirectory}/`, root), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await listFiles(relative));
    else if (SOURCE_EXTENSIONS.test(entry.name)) files.push(relative);
  }
  return files;
}

export async function appSourceFiles() {
  const classificados = new Set([...DENTRO, ...FORA]);
  const existentes = await listFiles("src");
  const semClasse = existentes.filter(file => !REGRA_DE_NEGOCIO.test(file) && !classificados.has(file));
  const sumidos = [...classificados].filter(file => !existentes.includes(file));
  if (semClasse.length || sumidos.length) {
    throw new Error(`tests/helpers/app-source.mjs desatualizado.${semClasse.length ? ` Classifique em DENTRO ou FORA: ${semClasse.join(", ")}.` : ""}${sumidos.length ? ` Não existem mais: ${sumidos.join(", ")}.` : ""}`);
  }
  return [...DENTRO];
}

export async function readAppSource() {
  const parts = await Promise.all((await appSourceFiles()).map(file => readFile(new URL(file, root), "utf8")));
  // No Windows o git pode entregar os arquivos com CRLF (core.autocrlf); os testes procuram "\n".
  return parts.join("\n").replace(/\r\n/g, "\n");
}
