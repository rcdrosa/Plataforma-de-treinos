const avatarStageCount = 8;

export function avatarClassSlug(className: string) {
  const value = className.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (value.startsWith("forj")) return "forjador";
  if (value.startsWith("sab")) return "sabio";
  if (value.startsWith("apr")) return "aprendiz";
  if (value.startsWith("corr")) return "corredor";
  if (value.startsWith("cal")) return "calis";
  if (value.startsWith("tank")) return "tank";
  return "lutador";
}

export function avatarStageForLevel(level = 1) {
  return Math.max(1, Math.min(avatarStageCount, Math.floor((Math.max(1, Number(level) || 1) - 1) / 6) + 1));
}

export function GameAvatar({ className, gender, level = 1, size = "card" }: {
  className: string;
  gender: string;
  level?: number;
  size?: "card" | "small" | "hero" | "tiny" | "gallery";
}) {
  const slug = avatarClassSlug(className);
  const stage = avatarStageForLevel(level);
  return <span className={`game-avatar ${size} ${gender}`} data-avatar-class={slug} data-avatar-stage={stage}><img src={`/avatars/progression/${slug}-${gender}-${stage}.webp`} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = `/avatars/${slug}-${gender}.png`; }} alt={`${className}, avatar ${gender === "female" ? "feminino" : "masculino"}, evolução ${stage}`} /></span>;
}
