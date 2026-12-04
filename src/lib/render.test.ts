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
    renderWallpaper(ctx, { ...state(), selectedTextId: null }, options());
    expect(names().filter((n) => n === "strokeRect")).toHaveLength(4);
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
