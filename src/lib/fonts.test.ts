import { afterEach, describe, expect, it, vi } from "vitest";
import type { FontId } from "@/types/editor";
import { FONT_OPTIONS, ensureFontsLoaded } from "./fonts";

const ALL_IDS: FontId[] = ["pretendard", "nanum-myeongjo", "nanum-pen", "gowun-dodum", "black-han-sans"];

function setFonts(value: unknown) {
  Object.defineProperty(document, "fonts", { value, configurable: true });
}

describe("FONT_OPTIONS", () => {
  it("FontId 5종을 빠짐없이 한 번씩 포함한다", () => {
    const ids = FONT_OPTIONS.map((o) => o.id);
    expect(ids).toHaveLength(ALL_IDS.length);
    expect(new Set(ids)).toEqual(new Set(ALL_IDS));
    for (const o of FONT_OPTIONS) expect(o.label.length).toBeGreaterThan(0);
  });
});

describe("ensureFontsLoaded", () => {
  afterEach(() => {
    vi.useRealTimers();
    // jsdom 기본값으로 되돌린다
    delete (document as { fonts?: unknown }).fonts;
  });

  it("각 family를 '16px family', '가A'로 load한다", async () => {
    const load = vi.fn().mockResolvedValue([]);
    setFonts({ load });
    await ensureFontsLoaded(['"A"', '"B"']);
    expect(load).toHaveBeenCalledWith('16px "A"', "가A");
    expect(load).toHaveBeenCalledWith('16px "B"', "가A");
  });

  it("document.fonts가 없으면 resolve한다", async () => {
    setFonts(undefined);
    await expect(ensureFontsLoaded(['"A"'])).resolves.toBeUndefined();
  });

  it("load가 reject해도 resolve한다", async () => {
    setFonts({ load: vi.fn().mockRejectedValue(new Error("fail")) });
    await expect(ensureFontsLoaded(['"A"'])).resolves.toBeUndefined();
  });

  it("타임아웃되면 resolve한다", async () => {
    vi.useFakeTimers();
    setFonts({ load: vi.fn(() => new Promise(() => {})) });
    let done = false;
    const p = ensureFontsLoaded(['"A"'], 1000).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(done).toBe(true);
  });
});
