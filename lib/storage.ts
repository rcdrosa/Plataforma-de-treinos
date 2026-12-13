// Armazenamento local e sincronização: notificação entre abas/componentes, leitura de JSON
// do localStorage como estado React, aviso de sincronização de treino e envio do histórico para a API.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { TrainingSyncMessage, WorkoutHistoryEntry } from "../types";
import type { StoredStateUpdate } from "./types";
import { appStorage, appStorageSyncedToCloud } from "./app-storage";

export const storedStateListeners = new Map<string, Set<() => void>>();

export function emitStoredState(key: string) {
  storedStateListeners.get(key)?.forEach((listener) => listener());
}

export function subscribeStoredState(key: string, listener: () => void) {
  const listeners = storedStateListeners.get(key) || new Set<() => void>();
  listeners.add(listener);
  storedStateListeners.set(key, listeners);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) storedStateListeners.delete(key);
  };
}

export function readStoredJson<T>(raw: string | null, fallback: T, normalize: (value: unknown) => T) {
  if (!raw) return fallback;
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function useStoredJsonState<T>(
  key: string,
  fallback: T,
  normalize: (value: unknown) => T,
): [T, (update: StoredStateUpdate<T>) => void] {
  const subscribe = useCallback((listener: () => void) => subscribeStoredState(key, listener), [key]);
  const getSnapshot = useCallback(() => appStorage.getItem(key), [key]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const value = useMemo(() => readStoredJson(raw, fallback, normalize), [fallback, normalize, raw]);
  const setValue = useCallback((update: StoredStateUpdate<T>) => {
    const current = readStoredJson(appStorage.getItem(key), fallback, normalize);
    const next = typeof update === "function"
      ? (update as (current: T) => T)(current)
      : update;
    appStorage.setItem(key, JSON.stringify(next));
    emitStoredState(key);
  }, [fallback, key, normalize]);
  return [value, setValue];
}

export const trainingSyncChannelName = "terra-sincronizacao-treino";
export function notifyTrainingSync(message: TrainingSyncMessage) {
  appStorage.setItem("terra-sinal-sincronizacao-treino", JSON.stringify(message));
  window.dispatchEvent(new CustomEvent<TrainingSyncMessage>(trainingSyncChannelName, { detail: message }));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(trainingSyncChannelName);
    channel.postMessage(message);
    channel.close();
  }
}

/**
 * Chamada à API antiga do histórico (Cloudflare D1). Com a nuvem ligada ela não é usada:
 * o histórico vai para o Supabase pela sincronização, a partir do cache local. Responde como uma
 * API vazia e bem-sucedida, para o app seguir o mesmo caminho de sempre (mesclar, excluir aqui).
 */
export async function workoutHistoryApi(input: string, init?: RequestInit): Promise<Response> {
  if (appStorageSyncedToCloud()) {
    return new Response(JSON.stringify({ entries: [] }), { status: 200, headers: { "content-type": "application/json" } });
  }
  return fetch(input, init);
}

export async function persistWorkoutHistory(entries: WorkoutHistoryEntry[]) {
  if (appStorageSyncedToCloud()) return; // na nuvem, o registro sobe pela sincronização
  const response = await fetch("/api/workout-history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ entries }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o registro de treinos.");
}
