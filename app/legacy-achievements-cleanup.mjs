export const LEGACY_CONQUISTAS_STORAGE_KEY = "rpg-terra-achievements";

export function removeLegacyConquistas(storage) {
  try {
    storage.removeItem(LEGACY_CONQUISTAS_STORAGE_KEY);
    return { removed: true };
  } catch {
    return { removed: false, reason: "storage-access-failed" };
  }
}
