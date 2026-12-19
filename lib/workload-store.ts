import {
  WORKLOAD_STORAGE_KEY,
  createDefaultLine,
  parseStoredWorkload,
  serializeStoredWorkload,
  type WorkloadLineDraft,
} from "./workload-form";

export interface WorkloadSnapshot {
  lines: WorkloadLineDraft[];
  hadCorruptData: boolean;
}

const DEFAULT_SNAPSHOT: WorkloadSnapshot = {
  lines: [createDefaultLine("initial-line-1")],
  hadCorruptData: false,
};

let cachedRaw: string | null | undefined;
let cachedSnapshot: WorkloadSnapshot = DEFAULT_SNAPSHOT;
const listeners = new Set<() => void>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * SSR-safe snapshot returning deterministic default workload lines.
 */
export function getServerWorkloadSnapshot(): WorkloadSnapshot {
  return DEFAULT_SNAPSHOT;
}

/**
 * Client snapshot reading localStorage with referential caching and graceful
 * recovery when stored data is invalid or corrupt.
 */
export function getWorkloadSnapshot(): WorkloadSnapshot {
  if (typeof window === "undefined") {
    return DEFAULT_SNAPSHOT;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
  } catch {
    return cachedSnapshot;
  }

  if (raw === cachedRaw) {
    return cachedSnapshot;
  }

  cachedRaw = raw;

  if (raw === null) {
    cachedSnapshot = { lines: DEFAULT_SNAPSHOT.lines, hadCorruptData: false };
    return cachedSnapshot;
  }

  const parsed = parseStoredWorkload(raw);
  if (parsed !== null) {
    cachedSnapshot = { lines: parsed, hadCorruptData: false };
    return cachedSnapshot;
  }

  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore storage access failures.
  }

  cachedRaw = null;
  cachedSnapshot = { lines: DEFAULT_SNAPSHOT.lines, hadCorruptData: true };
  return cachedSnapshot;
}

/**
 * Persists updated workload lines to localStorage and notifies subscribed React trees.
 */
export function writeWorkloadSnapshot(lines: WorkloadLineDraft[]): void {
  const serialized = serializeStoredWorkload(lines);
  cachedRaw = serialized;
  cachedSnapshot = { lines, hadCorruptData: false };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(WORKLOAD_STORAGE_KEY, serialized);
    } catch {
      // Ignore quota / security errors.
    }
  }

  emitChange();
}

/**
 * Subscribes to local and cross-tab localStorage workload updates.
 */
export function subscribeWorkloadStore(listener: () => void): () => void {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key === WORKLOAD_STORAGE_KEY || event.key === null) {
      cachedRaw = undefined;
      emitChange();
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}
