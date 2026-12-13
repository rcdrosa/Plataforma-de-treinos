import type { CSSProperties } from "react";
import { avatarAsset, avatarChromaticVariables } from "../catalogo-avatares.mjs";
import { temporadaAvatarStageForNivel } from "../progressao-avatar.mjs";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
export function avatarStageForNivel(level = 1) {
  return temporadaAvatarStageForNivel(level);
}

export function GameAvatar({ classId, className, genero, level = 1, size = "card", context }: {
  classId?: string;
  className: string;
  genero: string;
  level?: number;
  size?: "card" | "small" | "hero" | "tiny" | "gallery";
  context?: "hall" | "profile";
}) {
  const asset = avatarAsset({ classId, className, gender: genero, level });
  if (!asset) return <span className={`game-avatar ${size} unavailable`} role="img" aria-label={`Avatar indisponível para ${className}`}><small>Avatar indisponível</small></span>;
  const chromaticStyle=context ? avatarChromaticVariables(asset.classId) as CSSProperties : undefined;
  return <span className={`game-avatar ${size} ${genero}${context ? ` chromatic chromatic-${context}` : ""}`} style={chromaticStyle} data-avatar-season={asset.seasonId} data-avatar-class={asset.classId} data-avatar-stage={asset.stage}><img src={assetUrl(asset.path)} alt={`${asset.className}, avatar ${genero === "female" ? "feminino" : "masculino"}, estágio ${asset.stage}`} /></span>;
}
