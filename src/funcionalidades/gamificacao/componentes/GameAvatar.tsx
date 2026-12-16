import type { CSSProperties } from "react";
import { AVATAR_VARIANTES, avatarAsset, avatarChromaticVariables } from "../catalogo-avatares.mjs";
import { temporadaAvatarStageForNivel } from "../progressao-avatar.mjs";

import { assetUrl } from "../../../compartilhado/utilitarios/asset-url";
export function avatarStageForNivel(level = 1) {
  return temporadaAvatarStageForNivel(level);
}

// A2 (LGPD): o avatar é escolhido pela variante ("a" = Avatar 1, "b" = Avatar 2), sem gênero.
export function GameAvatar({ classId, className, variante, level = 1, size = "card", context }: {
  classId?: string;
  className: string;
  variante: string;
  level?: number;
  size?: "card" | "small" | "hero" | "tiny" | "gallery";
  context?: "hall" | "profile";
}) {
  const asset = avatarAsset({ classId, className, variant: variante, level });
  if (!asset) return <span className={`game-avatar ${size} unavailable`} role="img" aria-label={`Avatar indisponível para ${className}`}><small>Avatar indisponível</small></span>;
  const chromaticStyle=context ? avatarChromaticVariables(asset.classId) as CSSProperties : undefined;
  const rotuloVariante = AVATAR_VARIANTES.find(item => item.id === variante)?.label || "Avatar";
  return <span className={`game-avatar ${size} variante-${variante}${context ? ` chromatic chromatic-${context}` : ""}`} style={chromaticStyle} data-avatar-season={asset.seasonId} data-avatar-class={asset.classId} data-avatar-stage={asset.stage}><img src={assetUrl(asset.path)} alt={`${asset.className}, ${rotuloVariante}, estágio ${asset.stage}`} /></span>;
}
