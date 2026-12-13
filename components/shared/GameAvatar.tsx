import type { CSSProperties } from "react";
import { avatarAsset, avatarChromaticVariables, resolveAvatarClass } from "../../app/avatar-catalog.mjs";
import { seasonAvatarStageForLevel } from "../../app/avatar-progression.mjs";

import { assetUrl } from "../../lib/asset-url";
export function avatarClassSlug(className: string) {
  return resolveAvatarClass(className)?.id || "";
}

export function avatarStageForLevel(level = 1) {
  return seasonAvatarStageForLevel(level);
}

export function GameAvatar({ classId, className, gender, level = 1, size = "card", context }: {
  classId?: string;
  className: string;
  gender: string;
  level?: number;
  size?: "card" | "small" | "hero" | "tiny" | "gallery";
  context?: "hall" | "profile";
}) {
  const asset = avatarAsset({ classId, className, gender, level });
  if (!asset) return <span className={`game-avatar ${size} unavailable`} role="img" aria-label={`Avatar indisponível para ${className}`}><small>Avatar indisponível</small></span>;
  const chromaticStyle=context ? avatarChromaticVariables(asset.classId) as CSSProperties : undefined;
  return <span className={`game-avatar ${size} ${gender}${context ? ` chromatic chromatic-${context}` : ""}`} style={chromaticStyle} data-avatar-season={asset.seasonId} data-avatar-class={asset.classId} data-avatar-stage={asset.stage}><img src={assetUrl(asset.path)} alt={`${asset.className}, avatar ${gender === "female" ? "feminino" : "masculino"}, estágio ${asset.stage}`} /></span>;
}
