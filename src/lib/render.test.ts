import { describe, expect, it } from "vitest";
import type { EditorState, FontId, TextLayer } from "@/types/editor";
import { createDefaultText, createInitialState } from "./reducer";
import { renderWallpaper, type RenderOptions } from "./render";

interface Call {
  name: string;
  args: unknown[];
}

// jsdom에는 캔버스가 없으므로 메서드 호출을 기록하는 가짜 ctx
function fakeCtx(): { ctx: CanvasRenderingContext2D; calls: Call[]; names: () => string[] } {
  const calls: Call[] = [];
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push({ name, args });
    };
  const ctx = {
    font: "10px sans-serif",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "miter",
    textAlign: "start",
    textBaseline: "alphabetic",
    shadowColor: "transparent",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    measureText(text: string) {
      return { width: text.length * parseFloat(ctx.font) * 0.5 };
    },
    fillRect: record("fillRect"),
    strokeRect: record("strokeRect"),
    drawImage: record("drawImage"),
    save: record("save"),
    restore: record("restore"),
    translate: record("translate"),
    rotate: record("rotate"),
    setLineDash: record("setLineDash"),
    fillText: record("fillText"),
    strokeText: record("strokeText"),
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    calls,
    names: () => calls.map((c) => c.name),
  };
}

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

const IMAGE = {} as CanvasImageSource;

function options(patch: Partial<RenderOptions> = {}): RenderOptions {
  return { width: 1000, height: 2000, photo: IMAGE, fontFamilies: FAMILIES, showGuides: true, ...patch };
}

function state(texts: TextLayer[] = [createDefaultText("a")]): EditorState {
  return {
    ...createInitialState("iphone-15"),
    photo: { blobKey: "p", naturalWidth: 3000, naturalHeight: 4000, scale: 1, offsetX: 0, offsetY: 0 },
    texts,
    selectedTextId: texts[0]?.id ?? null,
  };
}

describe("renderWallpaper", () => {
  it("먼저 전체를 검은색으로 채운다", () => {
    const { ctx, calls } = fakeCtx();
    renderWallpaper(ctx, state(), options());
    expect(calls[0]).toEqual({ name: "fillRect", args: [0, 0, 1000, 2000] });
  });

  it("첫 채우기는 state.backgroundColor를 쓴다", () => {
    const { ctx } = fakeCtx();
    const fills: unknown[] = [];
    ctx.fillRect = () => {
      fills.push(ctx.fillStyle);
    };
    renderWallpaper(ctx, { ...state(), backgroundColor: "#336699" }, options({ showGuides: false }));
    expect(fills).toEqual(["#336699"]);
  });

  it("사진을 drawImage로 그린다", () => {
    const { ctx, calls } = fakeCtx();
    renderWallpaper(ctx, state(), options());
    const draw = calls.find((c) => c.name === "drawImage");
    expect(draw?.args[0]).toBe(IMAGE);
  });

  it("photo 옵션이 null이면 drawImage를 호출하지 않는다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state(), options({ photo: null }));
    expect(names()).not.toContain("drawImage");
  });

  it("state.photo가 null이면 drawImage를 호출하지 않는다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, { ...state(), photo: null }, options());
    expect(names()).not.toContain("drawImage");
  });

  it("showGuides=false면 가이드·선택 테두리를 그리지 않는다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state(), options({ showGuides: false }));
    expect(names()).not.toContain("setLineDash");
    expect(names()).not.toContain("strokeRect");
    expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
  });

  it("showGuides=true면 가이드 영역(시계·위젯·하단 버튼 2개)과 선택 테두리를 그린다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state(), options());
    expect(names()).toContain("setLineDash");
    // 배경 1 + 가이드 4
    expect(names().filter((n) => n === "fillRect")).toHaveLength(5);
    // 가이드 4 + 선택 테두리 1
    expect(names().filter((n) => n === "strokeRect")).toHaveLength(5);
  });

  it("선택된 텍스트가 없으면 선택 테두리를 그리지 않는다", () => {
    const { ctx, names } = fakeCtx();
    // 사진이 없어야 사진 핸들도 그리지 않는다
    renderWallpaper(ctx, { ...state(), photo: null, selectedTextId: null }, options());
    expect(names().filter((n) => n === "strokeRect")).toHaveLength(4);
  });

  describe("사진 크기 핸들", () => {
    // 3000×4000 사진, 1000×2000 캔버스: cover 1500×2000 → 보이는 영역 = 캔버스 전체
    // 가이드 블록(setLineDash ~ 첫 restore) 이후 호출만 본다
    function handleCalls(calls: Call[]): Call[] {
      const n = calls.map((c) => c.name);
      return calls.slice(n.indexOf("restore", n.indexOf("setLineDash")) + 1);
    }

    function selectNone(): EditorState {
      return { ...state(), selectedTextId: null };
    }

    it("텍스트 미선택 + 사진 + showGuides면 보이는 영역 테두리와 네 모서리 핸들을 그린다", () => {
      const { ctx, calls } = fakeCtx();
      const styles: { name: string; fill: unknown; stroke: unknown; lineWidth: number }[] = [];
      const origStroke = ctx.strokeRect;
      const origFill = ctx.fillRect;
      ctx.strokeRect = (...a: [number, number, number, number]) => {
        styles.push({ name: "strokeRect", fill: ctx.fillStyle, stroke: ctx.strokeStyle, lineWidth: ctx.lineWidth });
        origStroke(...a);
      };
      ctx.fillRect = (...a: [number, number, number, number]) => {
        styles.push({ name: "fillRect", fill: ctx.fillStyle, stroke: ctx.strokeStyle, lineWidth: ctx.lineWidth });
        origFill(...a);
      };
      renderWallpaper(ctx, selectNone(), options());

      const strokes = calls.filter((c) => c.name === "strokeRect");
      // 가이드 4 + 사진 테두리 1 + 핸들 4
      expect(strokes).toHaveLength(9);
      expect(strokes[4].args).toEqual([0, 0, 1000, 2000]);
      const s = 1000 * 0.035;
      const corners = [
        [0, 0],
        [1000, 0],
        [0, 2000],
        [1000, 2000],
      ];
      const handleRects = strokes.slice(5).map((c) => c.args);
      for (const [x, y] of corners) {
        expect(handleRects).toContainEqual([x - s / 2, y - s / 2, s, s]);
      }
      const fills = calls.filter((c) => c.name === "fillRect").slice(5).map((c) => c.args);
      expect(fills).toHaveLength(4);
      for (const [x, y] of corners) {
        expect(fills).toContainEqual([x - s / 2, y - s / 2, s, s]);
      }

      const strokeStyles = styles.filter((x) => x.name === "strokeRect").slice(4);
      expect(strokeStyles.every((x) => x.stroke === "#2997ff")).toBe(true);
      expect(strokeStyles[0].lineWidth).toBe(Math.max(1, 1000 * 0.004));
      const fillStyles = styles.filter((x) => x.name === "fillRect").slice(5);
      expect(fillStyles.every((x) => x.fill === "#ffffff")).toBe(true);
    });

    it("핸들은 가이드 다음에 그리고 save/restore로 감싼다", () => {
      const { ctx, calls } = fakeCtx();
      renderWallpaper(ctx, selectNone(), options());
      const rest = handleCalls(calls);
      expect(rest[0].name).toBe("save");
      expect(rest[rest.length - 1].name).toBe("restore");
      expect(rest.filter((c) => c.name === "strokeRect")).toHaveLength(5);
    });

    it("작은 사진은 그리기 영역 그대로 테두리를 그린다", () => {
      const { ctx, calls } = fakeCtx();
      const st = selectNone();
      // 3000×4000, scale 0.5 → 750×1000, 가운데: x 125, y 500
      renderWallpaper(ctx, { ...st, photo: { ...st.photo!, scale: 0.5 } }, options());
      expect(calls.filter((c) => c.name === "strokeRect")[4].args).toEqual([125, 500, 750, 1000]);
    });

    it("내보내기(showGuides=false)에서는 그리지 않는다", () => {
      const { ctx, names } = fakeCtx();
      renderWallpaper(ctx, selectNone(), options({ showGuides: false }));
      expect(names()).not.toContain("strokeRect");
      expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
    });

    it("텍스트가 선택되면 그리지 않는다", () => {
      const { ctx, names } = fakeCtx();
      renderWallpaper(ctx, state(), options());
      // 가이드 4 + 선택 테두리 1
      expect(names().filter((n) => n === "strokeRect")).toHaveLength(5);
      expect(names().filter((n) => n === "fillRect")).toHaveLength(5);
    });

    it("state.photo나 options.photo가 없으면 그리지 않는다", () => {
      for (const [st, opt] of [
        [{ ...selectNone(), photo: null }, options()],
        [selectNone(), options({ photo: null })],
      ] as const) {
        const { ctx, names } = fakeCtx();
        renderWallpaper(ctx, st, opt);
        expect(names().filter((n) => n === "strokeRect")).toHaveLength(4);
        expect(names().filter((n) => n === "fillRect")).toHaveLength(5);
      }
    });
  });

  it("stroke.enabled면 strokeText가 fillText보다 먼저 호출된다", () => {
    const t = { ...createDefaultText("a"), stroke: { enabled: true, color: "#000000", width: 0.08 } };
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state([t]), options());
    const n = names();
    expect(n).toContain("strokeText");
    expect(n.indexOf("strokeText")).toBeLessThan(n.indexOf("fillText"));
  });

  it("stroke가 꺼져 있으면 strokeText를 호출하지 않는다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state(), options());
    expect(names()).not.toContain("strokeText");
    expect(names()).toContain("fillText");
  });

  it("여러 줄 텍스트는 줄마다 fillText하고 회전을 라디안으로 적용한다", () => {
    const t = { ...createDefaultText("a"), text: "a\nb\nc", rotation: 90 };
    const { ctx, calls } = fakeCtx();
    renderWallpaper(ctx, state([t]), options({ showGuides: false }));
    expect(calls.filter((c) => c.name === "fillText")).toHaveLength(3);
    expect(calls.find((c) => c.name === "translate")?.args).toEqual([500, 1000]);
    expect(calls.find((c) => c.name === "rotate")?.args[0]).toBeCloseTo(Math.PI / 2);
  });

  it("save/restore 짝이 맞는다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state([createDefaultText("a"), createDefaultText("b")]), options());
    const n = names();
    expect(n.filter((x) => x === "save").length).toBe(n.filter((x) => x === "restore").length);
  });
});
