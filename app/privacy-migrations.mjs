export const LEGACY_MENSTRUAL_STORAGE_KEY = "rpg-terra-menstrual-settings";
export const LEGACY_MENSTRUAL_SEED_KEY = "rpg-terra-demo-menstrual-v44";
export const PRIVACY_CLEANUP_MIGRATION_KEY = "rpg-terra-privacy-cleanup-v1";

export function removeLegacyMenstrualData(storage) {
  if (storage.getItem(PRIVACY_CLEANUP_MIGRATION_KEY)) return false;
  storage.removeItem(LEGACY_MENSTRUAL_STORAGE_KEY);
  storage.removeItem(LEGACY_MENSTRUAL_SEED_KEY);
  storage.setItem(PRIVACY_CLEANUP_MIGRATION_KEY, "1");
  return true;
}
