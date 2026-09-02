export const LEGACY_ACHIEVEMENTS_STORAGE_KEY = "rpg-terra-achievements";

export function removeLegacyAchievements(storage) {
  try {
    storage.removeItem(LEGACY_ACHIEVEMENTS_STORAGE_KEY);
    return { removed: true };
  } catch {
    return { removed: false, reason: "storage-access-failed" };
  }
}
