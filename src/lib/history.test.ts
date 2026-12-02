import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, canRedo, canUndo, createHistory, withHistory } from "./history";

type Action = { type: "set"; value: number } | { type: "noop" };

function counter(state: { n: number }, action: Action): { n: number } {
  if (action.type === "noop" || action.value === state.n) return state;
  return { n: action.value };
}

const reduce = withHistory(counter);
const set = (value: number, record = true) => ({ type: "APPLY" as const, action: { type: "set" as const, value }, record });

describe("history", () => {
  it("createHistory는 빈 past/future로 시작한다", () => {
    const h = createHistory({ n: 0 });
    expect(h).toEqual({ past: [], present: { n: 0 }, future: [] });
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
  });

  it("record → undo → redo 순서", () => {
    let h = createHistory({ n: 0 });
    h = reduce(h, set(1));
    h = reduce(h, set(2));
    expect(h.present).toEqual({ n: 2 });
    expect(h.past).toEqual([{ n: 0 }, { n: 1 }]);
    expect(canUndo(h)).toBe(true);

    h = reduce(h, { type: "UNDO" });
    expect(h.present).toEqual({ n: 1 });
    expect(h.future).toEqual([{ n: 2 }]);
    expect(canRedo(h)).toBe(true);

    h = reduce(h, { type: "UNDO" });
    expect(h.present).toEqual({ n: 0 });
    expect(canUndo(h)).toBe(false);

    h = reduce(h, { type: "REDO" });
    h = reduce(h, { type: "REDO" });
    expect(h.present).toEqual({ n: 2 });
    expect(canRedo(h)).toBe(false);
  });

  it("되돌릴 것/다시 할 것이 없으면 같은 참조", () => {
    const h = createHistory({ n: 0 });
    expect(reduce(h, { type: "UNDO" })).toBe(h);
    expect(reduce(h, { type: "REDO" })).toBe(h);
  });

  it("undo 후 새 record는 future를 비운다", () => {
    let h = createHistory({ n: 0 });
    h = reduce(h, set(1));
    h = reduce(h, set(2));
    h = reduce(h, { type: "UNDO" });
    h = reduce(h, set(5));
    expect(h.future).toEqual([]);
    expect(h.past).toEqual([{ n: 0 }, { n: 1 }]);
    expect(h.present).toEqual({ n: 5 });
  });

  it("LIMIT를 넘으면 오래된 것부터 버리고 past 길이를 유지한다", () => {
    let h = createHistory({ n: 0 });
    for (let i = 1; i <= HISTORY_LIMIT + 10; i++) h = reduce(h, set(i));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    expect(h.past[0]).toEqual({ n: 10 });
    expect(h.past[HISTORY_LIMIT - 1]).toEqual({ n: HISTORY_LIMIT + 9 });
  });

  it("record:false는 present만 바꾸고 past는 그대로", () => {
    let h = createHistory({ n: 0 });
    h = reduce(h, set(1));
    const past = h.past;
    h = reduce(h, set(2, false));
    expect(h.present).toEqual({ n: 2 });
    expect(h.past).toBe(past);
  });

  it("드래그: 첫 이동만 record → undo 한 번으로 드래그 전으로 돌아간다", () => {
    let h = createHistory({ n: 0 });
    h = reduce(h, set(1, true));
    h = reduce(h, set(2, false));
    h = reduce(h, set(3, false));
    h = reduce(h, { type: "UNDO" });
    expect(h.present).toEqual({ n: 0 });
    expect(h.future).toEqual([{ n: 3 }]);
  });

  it("변화 없는 액션은 기록하지 않는다", () => {
    let h = createHistory({ n: 0 });
    h = reduce(h, set(1));
    const before = h;
    expect(reduce(h, { type: "APPLY", action: { type: "noop" }, record: true })).toBe(before);
    expect(reduce(h, set(1))).toBe(before);
  });
});
