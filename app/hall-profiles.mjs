export const guildMasterProfile = {
    id: "guild-master",
    name: "Mestre da Guilda",
    role: "guild-master",
    roleLabel: "Mestre da Guilda",
    className: "Comandante da Forja",
    level: 1,
    initials: "MG",
    color: "ember",
    avatarGender: "male",
    avatarSrc: "/avatars/mestre-ricardo-rr.png",
    pin: "0000",
    active: true,
    quarantined: false,
  };

export const administrativeProfiles = [guildMasterProfile];

const rolePriority = new Map([["guild-master", 0], ["counselor", 1], ["practitioner", 2]]);

export function profileRole(profile) {
  return profile?.role || "practitioner";
}

export function sortHallProfiles(profiles) {
  return [...profiles].sort((left, right) => {
    const leftRole = profileRole(left);
    const rightRole = profileRole(right);
    const priority = (rolePriority.get(leftRole) ?? 99) - (rolePriority.get(rightRole) ?? 99);
    if (priority) return priority;
    if (leftRole === "practitioner" && rightRole === "practitioner") {
      return Number(right.level || 0) - Number(left.level || 0)
        || String(left.name).localeCompare(String(right.name), "pt-BR", { sensitivity: "base" });
    }
    return String(left.name).localeCompare(String(right.name), "pt-BR", { sensitivity: "base" });
  });
}

export function filterHallProfiles(profiles, query) {
  const normalized = String(query || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!normalized) return profiles;
  return profiles.filter(profile => `${profile.name} ${profile.roleLabel || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalized));
}
