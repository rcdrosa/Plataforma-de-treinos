// Dados de demonstração para os testes das «Alterações guardadas» (M-20270101-01): alunos, um treinador, o administrador
// com PIN já trocado, e itens postos na fila guardada deste navegador do jeito que o motor os grava (chave, unidade, valor e base).
export const PIN_ADMIN = "4826", PIN_ALUNO = "2468", PIN_TREINADOR = "1357";
const aluno = (id, name, extra = {}) => ({ id, name, role: "practitioner", className: "Forjador", classId: "forjador", level: 1, xpBalance: 0, xpTotal: 0, xpRewardIds: [], initials: "JD", color: "ember", pin: PIN_ALUNO, birthDate: "", active: true, quarantined: false, avatarGender: "female", avatarVariant: "a", isTestData: false, ...extra });
export const JOY = aluno("practitioner-joy-demo", "Joy Demonstração"), LIA = aluno("practitioner-lia-demo", "Lia Demonstração");
export const TREINADOR = { id: "counselor-teo-demo", name: "Téo Demonstração", role: "counselor", roleLabel: "Professor", className: "Treinador", level: 1, initials: "TD", color: "moss", avatarSrc: "/avatars/conselheira-pro-dai.png", pin: PIN_TREINADOR, practitionerIds: [JOY.id], active: true, quarantined: false, quarantinedAt: null };
export const docsDemonstracao = () => ({ "terra-alunos": [JOY, LIA], "terra-treinadores-v1": [TREINADOR], "terra-perfil-administrador-v1": { version: 1, avatarId: "master-rr", pin: PIN_ADMIN } });
/** Item por aluno: o apelido mudou aqui e no outro computador. */
export const itemDoAluno = (p, apelido, at) => ({ key: "terra-alunos", id: p.id, localValue: JSON.stringify({ ...p, nickname: apelido }), temBase: true, baseUnidade: JSON.stringify(p), baseVersion: 1, remoteVersion: 2, at });
/** Expressão que troca a lista de itens guardados deste navegador. */
export const porItens = (itens) => `(()=>{const f=JSON.parse(localStorage.getItem('terra-nuvem-fila-v1')||'{"v":1,"pending":[],"conflicts":[]}');f.conflicts=${JSON.stringify(itens)};localStorage.setItem('terra-nuvem-fila-v1',JSON.stringify(f));return true})()`;
