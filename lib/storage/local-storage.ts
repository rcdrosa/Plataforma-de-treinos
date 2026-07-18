export type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createStorageAdapter(storage?: StoragePort) {
  return {
    get(key: string) {
      return storage?.getItem(key) ?? null;
    },
    set(key: string, value: string) {
      storage?.setItem(key, value);
    },
    remove(key: string) {
      storage?.removeItem(key);
    },
  };
}

export const localStorageAdapter = createStorageAdapter(
  typeof window === "undefined" ? undefined : window.localStorage,
);
