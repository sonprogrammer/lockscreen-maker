import { describe, expect, it } from "vitest";
import type { EditorState, FontId, TextLayer } from "@/types/editor";
import { createDefaultText, createInitialState } from "./reducer";
import { renderWallpaper, type RenderOptions } from "./render";

interface Call {
  name: string;
  args: unknown[];
}

const CANVAS = {} as HTMLCanvasElement; // ctx.canvas (유리 가이드가 자기 캔버스를 다시 그릴 때 쓴다)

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
    filter: "none",
    canvas: CANVAS,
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
    beginPath: record("beginPath"),
    roundRect: record("roundRect"),
    arc: record("arc"),
    clip: record("clip"),
    fill: record("fill"),
    stroke: record("stroke"),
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

function photoDraws(calls: Call[]): Call[] {
  return calls.filter((c) => c.name === "drawImage" && c.args[0] === IMAGE);
}

function expectClose(actual: unknown[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((v, i) => expect(actual[i] as number).toBeCloseTo(v));
}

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

  it("photo 옵션이 null이면 사진을 그리지 않는다", () => {
    const { ctx, calls } = fakeCtx();
    renderWallpaper(ctx, state(), options({ photo: null }));
    expect(photoDraws(calls)).toHaveLength(0);
  });

  it("state.photo가 null이면 사진을 그리지 않는다", () => {
    const { ctx, calls } = fakeCtx();
    renderWallpaper(ctx, { ...state(), photo: null }, options());
    expect(photoDraws(calls)).toHaveLength(0);
  });

  it("showGuides=false면 가이드·선택 테두리를 그리지 않는다", () => {
    const { ctx, calls, names } = fakeCtx();
    renderWallpaper(ctx, state(), options({ showGuides: false }));
    expect(names()).not.toContain("strokeRect");
    expect(names()).not.toContain("clip");
    expect(names()).not.toContain("stroke");
    expect(calls.filter((c) => c.args[0] === CANVAS)).toHaveLength(0);
    expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
  });

  describe("유리 가이드", () => {
    // 1000×2000 캔버스, devices.ts GUIDES:
    // 시계 {0.1, 0.11, 0.8, 0.17}, 위젯 {0.1, 0.29, 0.8, 0.08}, 버튼 {0.08, 0.88, 0.16, 0.07}·{0.76, 0.88, 0.16, 0.07}
    it("시계·위젯은 둥근 사각형, 하단 버튼 2개는 영역 가운데 원으로 그린다", () => {
      const { ctx, calls } = fakeCtx();
      renderWallpaper(ctx, state(), options());
      const rects = calls.filter((c) => c.name === "roundRect");
      expect(rects).toHaveLength(2);
      expectClose(rects[0].args.slice(0, 4), [100, 220, 800, 340]);
      expectClose(rects[1].args.slice(0, 4), [100, 580, 800, 160]);
      const arcs = calls.filter((c) => c.name === "arc");
      expect(arcs).toHaveLength(2);
      // 버튼 160×140px → 반지름 70
      expectClose(arcs[0].args.slice(0, 5), [160, 1830, 70, 0, Math.PI * 2]);
      expectClose(arcs[1].args.slice(0, 5), [840, 1830, 70, 0, Math.PI * 2]);
    });

    it("점선 없이, 각 가이드를 clip한 뒤 그 아래 캔버스를 blur 필터로 다시 그리고 반투명 채우기·테두리를 한다", () => {
      const { ctx, calls, names } = fakeCtx();
      const filters: { name: string; filter: string }[] = [];
      for (const name of ["drawImage", "fill"] as const) {
        const orig = ctx[name] as (...a: unknown[]) => void;
        (ctx as unknown as Record<string, unknown>)[name] = (...a: unknown[]) => {
          filters.push({ name, filter: ctx.filter });
          orig(...a);
        };
      }
      renderWallpaper(ctx, state(), options());

      expect(names()).not.toContain("setLineDash");
      expect(names().filter((n) => n === "clip")).toHaveLength(4);
      expect(names().filter((n) => n === "fill")).toHaveLength(4);
      expect(names().filter((n) => n === "stroke")).toHaveLength(4);

      const glass = calls.filter((c) => c.args[0] === CANVAS);
      expect(glass).toHaveLength(4);
      expect(names().indexOf("clip")).toBeLessThan(calls.indexOf(glass[0]));
      // drawImage 순서: 사진 1 → 유리 4
      const glassFilters = filters.filter((f) => f.name === "drawImage").slice(1);
      expect(glassFilters.every((f) => /^blur\(\d/.test(f.filter))).toBe(true);
      expect(filters.filter((f) => f.name === "fill").every((f) => f.filter === "none")).toBe(true);
    });

    it("blur 다시 그리기는 가이드 주변 영역만, 캔버스 안에서 같은 자리로 복사한다", () => {
      const { ctx, calls } = fakeCtx();
      renderWallpaper(ctx, state(), options());
      for (const c of calls.filter((x) => x.args[0] === CANVAS)) {
        const [sx, sy, sw, sh, dx, dy, dw, dh] = c.args.slice(1) as number[];
        expect([dx, dy, dw, dh]).toEqual([sx, sy, sw, sh]);
        expect(sx).toBeGreaterThanOrEqual(0);
        expect(sy).toBeGreaterThanOrEqual(0);
        expect(sx + sw).toBeLessThanOrEqual(1000);
        expect(sy + sh).toBeLessThanOrEqual(2000);
        expect(sw * sh).toBeLessThan(1000 * 2000);
      }
    });

    it("사진이 없어도 유리 가이드를 그린다", () => {
      const { ctx, calls } = fakeCtx();
      renderWallpaper(ctx, { ...state(), photo: null }, options());
      expect(calls.filter((c) => c.args[0] === CANVAS)).toHaveLength(4);
    });
  });

  it("showGuides=true면 선택 테두리를 strokeRect로 그린다", () => {
    const { ctx, names } = fakeCtx();
    renderWallpaper(ctx, state(), options());
    expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
    expect(names().filter((n) => n === "strokeRect")).toHaveLength(1);
  });

  it("선택된 텍스트가 없으면 선택 테두리를 그리지 않는다", () => {
    const { ctx, names } = fakeCtx();
    // 사진이 없어야 사진 핸들도 그리지 않는다
    renderWallpaper(ctx, { ...state(), photo: null, selectedTextId: null }, options());
    expect(names().filter((n) => n === "strokeRect")).toHaveLength(0);
  });

  describe("사진 크기 핸들", () => {
    // 3000×4000 사진, 1000×2000 캔버스: cover 1500×2000 → 보이는 영역 = 캔버스 전체
    // 가이드 블록(마지막 가이드 stroke 다음 restore까지) 이후 호출만 본다
    function handleCalls(calls: Call[]): Call[] {
      const n = calls.map((c) => c.name);
      return calls.slice(n.indexOf("restore", n.lastIndexOf("stroke")) + 1);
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
      // 사진 테두리 1 + 핸들 4
      expect(strokes).toHaveLength(5);
      expect(strokes[0].args).toEqual([0, 0, 1000, 2000]);
      const s = 1000 * 0.035;
      const corners = [
        [0, 0],
        [1000, 0],
        [0, 2000],
        [1000, 2000],
      ];
      const handleRects = strokes.slice(1).map((c) => c.args);
      for (const [x, y] of corners) {
        expect(handleRects).toContainEqual([x - s / 2, y - s / 2, s, s]);
      }
      const fills = calls.filter((c) => c.name === "fillRect").slice(1).map((c) => c.args);
      expect(fills).toHaveLength(4);
      for (const [x, y] of corners) {
        expect(fills).toContainEqual([x - s / 2, y - s / 2, s, s]);
      }

      const strokeStyles = styles.filter((x) => x.name === "strokeRect");
      expect(strokeStyles.every((x) => x.stroke === "#2997ff")).toBe(true);
      expect(strokeStyles[0].lineWidth).toBe(Math.max(1, 1000 * 0.004));
      const fillStyles = styles.filter((x) => x.name === "fillRect").slice(1);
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
      expect(calls.filter((c) => c.name === "strokeRect")[0].args).toEqual([125, 500, 750, 1000]);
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
      // 선택 테두리 1
      expect(names().filter((n) => n === "strokeRect")).toHaveLength(1);
      expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
    });

    it("state.photo나 options.photo가 없으면 그리지 않는다", () => {
      for (const [st, opt] of [
        [{ ...selectNone(), photo: null }, options()],
        [selectNone(), options({ photo: null })],
      ] as const) {
        const { ctx, names } = fakeCtx();
        renderWallpaper(ctx, st, opt);
        expect(names().filter((n) => n === "strokeRect")).toHaveLength(0);
        expect(names().filter((n) => n === "fillRect")).toHaveLength(1);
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
