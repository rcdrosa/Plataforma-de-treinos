import { rotuloCargoExibicao } from "../../compartilhado/utilitarios/rotulos-exibicao.mjs";

export const guildMasterProfile = {
    id: "guild-master",
    // Texto de exibição (este perfil não é gravado; o id "guild-master" é que identifica o administrador).
    name: "Administrador",
    role: "guild-master",
    roleLabel: "Administrador",
    className: "Administrador",
    level: 1,
    initials: "MG",
    color: "ember",
    avatarVariant: "b",
    avatarSrc: "/avatars/mestre-ricardo-rr.png",
    pin: "0000",
    active: true,
    quarantined: false,
  };

export const administrativePerfis = [guildMasterProfile];

const rolePriority = new Map([["guild-master", 0], ["counselor", 1], ["practitioner", 2]]);

export function perfilRole(profile) {
  return profile?.role || "practitioner";
}

export function sortPerfisSelecao(perfis) {
  return [...perfis].sort((left, right) => {
    const leftRole = perfilRole(left);
    const rightRole = perfilRole(right);
    const priority = (rolePriority.get(leftRole) ?? 99) - (rolePriority.get(rightRole) ?? 99);
    if (priority) return priority;
    if (leftRole === "practitioner" && rightRole === "practitioner") {
      return Number(right.level || 0) - Number(left.level || 0)
        || String(left.name).localeCompare(String(right.name), "pt-BR", { sensitivity: "base" });
    }
    return String(left.name).localeCompare(String(right.name), "pt-BR", { sensitivity: "base" });
  });
}

export function filterPerfisSelecao(perfis, query) {
  const normalized = String(query || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!normalized) return perfis;
  // A3: o aluno é achado pelo nome e pelo apelido. O cargo vale como está gravado e como aparece na tela.
  return perfis.filter(profile => `${profile.name} ${typeof profile.nickname === "string" ? profile.nickname : ""} ${profile.roleLabel || ""} ${profile.roleLabel ? rotuloCargoExibicao(profile.roleLabel) : ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalized));
}
