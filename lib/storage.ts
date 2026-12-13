// Armazenamento local e sincronização: notificação entre abas/componentes, leitura de JSON
// do localStorage como estado React, aviso de sincronização de treino e envio do histórico para a API.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { TrainingSyncMessage, WorkoutHistoryEntry } from "../types";
import type { StoredStateUpdate } from "./types";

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
  const getSnapshot = useCallback(() => window.localStorage.getItem(key), [key]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const value = useMemo(() => readStoredJson(raw, fallback, normalize), [fallback, normalize, raw]);
  const setValue = useCallback((update: StoredStateUpdate<T>) => {
    const current = readStoredJson(window.localStorage.getItem(key), fallback, normalize);
    const next = typeof update === "function"
      ? (update as (current: T) => T)(current)
      : update;
    window.localStorage.setItem(key, JSON.stringify(next));
    emitStoredState(key);
  }, [fallback, key, normalize]);
  return [value, setValue];
}

export const trainingSyncChannelName = "rpg-terra-training-sync";
export function notifyTrainingSync(message: TrainingSyncMessage) {
  window.localStorage.setItem("rpg-terra-training-sync-pulse", JSON.stringify(message));
  window.dispatchEvent(new CustomEvent<TrainingSyncMessage>(trainingSyncChannelName, { detail: message }));
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(trainingSyncChannelName);
    channel.postMessage(message);
    channel.close();
  }
}

export async function persistWorkoutHistory(entries: WorkoutHistoryEntry[]) {
  const response = await fetch("/api/workout-history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ entries }),
  });
  if (!response.ok) throw new Error("Não foi possível salvar o registro de treinos.");
}
