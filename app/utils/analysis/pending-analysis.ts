import { ref } from "vue";
import type { AnalysisEntry } from "#shared/types/domain";
import { plainData } from "~/utils/serialization";

type SessionStorage = Pick<Storage, "getItem" | "setItem" | "removeItem"> & Partial<Pick<Storage, "key" | "length">>;
export type AnalysisOperation = { isCurrent(): boolean; finish(): void };
const PREFIX = "strava_pending_analysis:";

/** Account-scoped recovery and a shared lock across page navigation. */
export function createPendingAnalysis(storage?: SessionStorage) {
  const entry = ref<AnalysisEntry | null>(null);
  const busy = ref(false);
  let owner: string | null = null;
  let operation = 0;
  function activate(uid: string | null) {
    if (owner === uid) return;
    owner = uid;
    ++operation;
    busy.value = false;
    entry.value = null;
    if (!uid) return;
    try {
      const saved = JSON.parse(storage?.getItem(PREFIX + uid) || "null");
      if (saved && typeof saved.id === "string" && typeof saved.date === "string" && typeof saved.analysis === "string") entry.value = saved;
    } catch { /* Storage may be unavailable or contain a damaged draft. */ }
  }
  function remember(value: AnalysisEntry) {
    if (!owner) throw new Error("No account is connected.");
    entry.value = plainData(value);
    try { storage?.setItem(PREFIX + owner, JSON.stringify(entry.value)); }
    catch { /* Keep the in-memory draft when browser storage is unavailable. */ }
  }
  function clear() {
    if (owner) {
      try { storage?.removeItem(PREFIX + owner); }
      catch { /* In-memory state can still be cleared. */ }
    }
    entry.value = null;
  }
  function logout() {
    clear();
    // A logout can happen before Firebase identifies the owner of a restored draft.
    try {
      const keys: string[] = [];
      for (let index = 0; index < (storage?.length ?? 0); index++) {
        const key = storage?.key?.(index);
        if (key?.startsWith(PREFIX)) keys.push(key);
      }
      keys.forEach((key) => storage?.removeItem(key));
    } catch { /* Browser storage may be blocked. */ }
    activate(null);
  }
  function begin(): AnalysisOperation | null {
    if (!owner || busy.value) return null;
    busy.value = true;
    const ticket = ++operation;
    const isCurrent = () => ticket === operation;
    return { isCurrent, finish: () => { if (isCurrent()) busy.value = false; } };
  }
  return { entry, busy, activate, remember, clear, logout, begin };
}
