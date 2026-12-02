import type { EditorState } from "@/types/editor";

// IndexedDB 자동 저장 (ADR-005). 모든 함수는 에러를 던지지 않고 실패 시 false/null을 반환한다.
// indexedDB는 정적 export 빌드(서버)에 없으므로 모듈 최상위가 아니라 호출 시점에 확인한다.

const DB_NAME = "lockscreen-maker";
const DB_VERSION = 1;
const STATE_STORE = "state";
const PHOTO_STORE = "photos";
const STATE_KEY = "current";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  });
}

// store 하나에 트랜잭션을 열어 fn을 실행하고, 트랜잭션 완료 후 마지막 요청 결과를 돌려준다.
async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = fn(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveState(state: EditorState): Promise<boolean> {
  try {
    const data: EditorState = { ...state, selectedTextId: null };
    await withStore(STATE_STORE, "readwrite", (s) => s.put(data, STATE_KEY));
    return true;
  } catch {
    return false;
  }
}

// 최소한의 형태 검사만 한다. 값 보정은 reducer의 LOAD_STATE 몫이다.
export async function loadState(): Promise<EditorState | null> {
  try {
    const data: unknown = await withStore(STATE_STORE, "readonly", (s) => s.get(STATE_KEY));
    if (typeof data !== "object" || data === null) return null;
    const obj = data as Record<string, unknown>;
    if (typeof obj.deviceId !== "string" || !Array.isArray(obj.texts)) return null;
    return data as EditorState;
  } catch {
    return null;
  }
}

export async function savePhoto(key: string, blob: Blob): Promise<boolean> {
  try {
    await withStore(PHOTO_STORE, "readwrite", (s) => s.put(blob, key));
    return true;
  } catch {
    return false;
  }
}

export async function loadPhoto(key: string): Promise<Blob | null> {
  try {
    const blob: unknown = await withStore(PHOTO_STORE, "readonly", (s) => s.get(key));
    return blob instanceof Blob ? blob : null;
  } catch {
    return null;
  }
}

export async function deletePhotosExcept(keepKey: string | null): Promise<void> {
  try {
    const keys = await withStore(PHOTO_STORE, "readonly", (s) => s.getAllKeys());
    const stale = keys.filter((k) => k !== keepKey);
    if (stale.length === 0) return;
    await withStore(PHOTO_STORE, "readwrite", (s) => {
      let last!: IDBRequest<undefined>;
      for (const k of stale) last = s.delete(k);
      return last;
    });
  } catch {
    // 정리 실패는 무시한다.
  }
}

// 마지막 save 호출만 delayMs 뒤 저장한다. flush는 대기 중인 저장을 즉시 실행한다.
export function createDebouncedSaver(delayMs: number): { save(state: EditorState): void; flush(): Promise<void> } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: EditorState | null = null;

  async function run(): Promise<void> {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const state = pending;
    pending = null;
    if (state) await saveState(state);
  }

  return {
    save(state) {
      pending = state;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => void run(), delayMs);
    },
    flush: run,
  };
}
