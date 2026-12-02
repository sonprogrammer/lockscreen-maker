export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export type HistoryAction<A> =
  | { type: "APPLY"; action: A; record: boolean } // record=false면 present만 교체(드래그 중간값, 선택 변경)
  | { type: "UNDO" }
  | { type: "REDO" };

export const HISTORY_LIMIT = 50;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export function canUndo(h: History<unknown>): boolean {
  return h.past.length > 0;
}

export function canRedo(h: History<unknown>): boolean {
  return h.future.length > 0;
}

export function withHistory<T, A>(reducer: (s: T, a: A) => T): (h: History<T>, a: HistoryAction<A>) => History<T> {
  return (h, a) => {
    switch (a.type) {
      case "APPLY": {
        const next = reducer(h.present, a.action);
        if (next === h.present) return h;
        if (!a.record) return { ...h, present: next };
        return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [] };
      }
      case "UNDO": {
        if (!canUndo(h)) return h;
        return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
      }
      case "REDO": {
        if (!canRedo(h)) return h;
        return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
      }
    }
  };
}
