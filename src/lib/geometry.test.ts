import { describe, expect, it } from "vitest";
import type { FontId, PhotoLayer, TextLayer } from "@/types/editor";
import {
  PHOTO_SCALE_MAX,
  PHOTO_SCALE_MIN,
  clampPhotoOffset,
  fontString,
  hitTestText,
  hitTestPhotoHandle,
  measureTextBox,
  photoDrawRect,
  photoHandlePoints,
  textEditorBox,
  visiblePhotoRect,
} from "./geometry";
import { createDefaultText } from "./reducer";

// jsdom에는 캔버스가 없으므로 measureText만 흉내 내는 가짜 ctx: 폭 = 글자수 * fontSizePx * 0.5
function fakeCtx(): CanvasRenderingContext2D {
  const ctx = {
    font: "10px sans-serif",
    measureText(text: string) {
      const px = parseFloat(ctx.font);
      return { width: text.length * px * 0.5 };
    },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

const W = 1000;
const H = 2000;

function photo(naturalWidth: number, naturalHeight: number, patch: Partial<PhotoLayer> = {}): PhotoLayer {
  return { blobKey: "p", naturalWidth, naturalHeight, scale: 1, offsetX: 0, offsetY: 0, ...patch };
}

function text(id: string, patch: Partial<TextLayer> = {}): TextLayer {
  // fontSize 0.05 * H 2000 = 100px, "abcd" → 200 x 120 박스
  return { ...createDefaultText(id), text: "abcd", ...patch };
}

describe("photoDrawRect", () => {
  it("가로 사진은 높이를 맞추고 가운데 정렬해 캔버스를 덮는다", () => {
    const r = photoDrawRect(photo(4000, 3000), W, H);
    expect(r.h).toBeCloseTo(H);
    expect(r.w).toBeCloseTo((4000 / 3000) * H);
    expect(r.x).toBeLessThanOrEqual(0);
    expect(r.y).toBeCloseTo(0);
    expect(r.x + r.w).toBeGreaterThanOrEqual(W);
    expect(r.x + r.w / 2).toBeCloseTo(W / 2);
  });

  it("세로로 긴 사진은 너비를 맞추고 캔버스를 덮는다", () => {
    const r = photoDrawRect(photo(1000, 4000), W, H);
    expect(r.w).toBeCloseTo(W);
    expect(r.h).toBeCloseTo(4000);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeLessThanOrEqual(0);
    expect(r.y + r.h).toBeGreaterThanOrEqual(H);
  });

  it("scale 2면 크기가 2배이고 중심은 유지된다", () => {
    const r1 = photoDrawRect(photo(4000, 3000), W, H);
    const r2 = photoDrawRect(photo(4000, 3000, { scale: 2 }), W, H);
    expect(r2.w).toBeCloseTo(r1.w * 2);
    expect(r2.h).toBeCloseTo(r1.h * 2);
    expect(r2.x + r2.w / 2).toBeCloseTo(W / 2);
    expect(r2.y + r2.h / 2).toBeCloseTo(H / 2);
  });

  it("offset은 캔버스 크기 대비 비율로 이동한다", () => {
    const r0 = photoDrawRect(photo(1000, 2000, { scale: 2 }), W, H);
    const r = photoDrawRect(photo(1000, 2000, { scale: 2, offsetX: 0.1, offsetY: -0.2 }), W, H);
    expect(r.x - r0.x).toBeCloseTo(0.1 * W);
    expect(r.y - r0.y).toBeCloseTo(-0.2 * H);
  });
});

describe("clampPhotoOffset", () => {
  it("scale 1에서 비율이 같으면 offset은 0으로 줄어든다", () => {
    const c = clampPhotoOffset(photo(1000, 2000, { offsetX: 0.5, offsetY: -0.5 }), W, H);
    expect(c.offsetX).toBeCloseTo(0);
    expect(c.offsetY).toBeCloseTo(0);
  });

  it("큰 offset을 빈 공간이 생기지 않는 범위로 줄인다", () => {
    // 같은 비율, scale 2 → 허용 범위 ±0.5
    const p = photo(1000, 2000, { scale: 2, offsetX: 1, offsetY: -1 });
    const c = clampPhotoOffset(p, W, H);
    expect(c).toEqual({ offsetX: 0.5, offsetY: -0.5 });
    const r = photoDrawRect({ ...p, ...c }, W, H);
    expect(r.x).toBeLessThanOrEqual(1e-6);
    expect(r.y).toBeLessThanOrEqual(1e-6);
    expect(r.x + r.w).toBeGreaterThanOrEqual(W - 1e-6);
    expect(r.y + r.h).toBeGreaterThanOrEqual(H - 1e-6);
    // 경계에 딱 붙는다
    expect(r.x).toBeCloseTo(0);
    expect(r.y + r.h).toBeCloseTo(H);
  });

  it("범위 안의 offset은 그대로 둔다", () => {
    const p = photo(4000, 3000, { scale: 2, offsetX: 0.1, offsetY: 0.1 });
    expect(clampPhotoOffset(p, W, H)).toEqual({ offsetX: 0.1, offsetY: 0.1 });
  });

  it("캔버스보다 작은 사진은 캔버스 밖으로 나가지 않는 범위로 줄인다", () => {
    // 같은 비율, scale 0.5 → 사진 500x1000, 허용 범위 ±0.25
    const p = photo(1000, 2000, { scale: 0.5, offsetX: 1, offsetY: -1 });
    const c = clampPhotoOffset(p, W, H);
    expect(c.offsetX).toBeCloseTo(0.25);
    expect(c.offsetY).toBeCloseTo(-0.25);
    const r = photoDrawRect({ ...p, ...c }, W, H);
    expect(r.x + r.w).toBeCloseTo(W);
    expect(r.y).toBeCloseTo(0);
  });

  it("작은 사진의 범위 안 offset은 그대로 둔다", () => {
    const p = photo(1000, 2000, { scale: 0.5, offsetX: 0.1, offsetY: -0.2 });
    expect(clampPhotoOffset(p, W, H)).toEqual({ offsetX: 0.1, offsetY: -0.2 });
  });

  it("축마다 독립적으로 보정한다: 가로는 크고 세로는 작은 사진", () => {
    // 4000x3000 가로 사진, cover 높이 2000 → scale 0.5면 1333x1000
    // 가로: 캔버스보다 큼 → ±(1333-1000)/2000, 세로: 작음 → ±(2000-1000)/4000 = ±0.25
    const p = photo(4000, 3000, { scale: 0.5, offsetX: 1, offsetY: 1 });
    const c = clampPhotoOffset(p, W, H);
    expect(c.offsetX).toBeCloseTo((4000 / 3000) * 1000 / 2000 - 0.5);
    expect(c.offsetY).toBeCloseTo(0.25);
  });
});

describe("PHOTO_SCALE_MIN / PHOTO_SCALE_MAX", () => {
  it("scale 범위는 0.2~5", () => {
    expect(PHOTO_SCALE_MIN).toBe(0.2);
    expect(PHOTO_SCALE_MAX).toBe(5);
  });
});

describe("visiblePhotoRect", () => {
  it("캔버스보다 큰 사진은 캔버스 영역으로 잘린다", () => {
    // 정사각형 cover → 2000×2000, x -500~1500
    expect(visiblePhotoRect(photo(500, 500), W, H)).toEqual({ x: 0, y: 0, w: W, h: H });
  });

  it("캔버스 안의 작은 사진은 그리기 영역 그대로", () => {
    // scale 0.25 → 500×500, 가운데
    expect(visiblePhotoRect(photo(500, 500, { scale: 0.25 }), W, H)).toEqual({ x: 250, y: 750, w: 500, h: 500 });
  });

  it("한 축만 넘치면 그 축만 잘린다", () => {
    // scale 0.75 → 1500×1500, offsetY 0.1 → y 250+200=450
    const r = visiblePhotoRect(photo(500, 500, { scale: 0.75, offsetY: 0.1 }), W, H);
    expect(r).toEqual({ x: 0, y: 450, w: W, h: 1500 });
  });
});

describe("photoHandlePoints", () => {
  it("보이는 영역의 네 모서리", () => {
    expect(photoHandlePoints(photo(500, 500, { scale: 0.25 }), W, H)).toEqual({
      nw: { x: 250, y: 750 },
      ne: { x: 750, y: 750 },
      sw: { x: 250, y: 1250 },
      se: { x: 750, y: 1250 },
    });
  });

  it("큰 사진은 캔버스 모서리", () => {
    expect(photoHandlePoints(photo(500, 500), W, H).se).toEqual({ x: W, y: H });
  });
});

describe("hitTestPhotoHandle", () => {
  const small = photo(500, 500, { scale: 0.25 }); // 250~750 × 750~1250

  it("핸들 반경 안이면 그 모서리", () => {
    expect(hitTestPhotoHandle(small, 260, 740, 30, W, H)).toBe("nw");
    expect(hitTestPhotoHandle(small, 780, 1280, 30, W, H)).toBe("se");
    expect(hitTestPhotoHandle(small, 750, 750, 30, W, H)).toBe("ne");
  });

  it("정사각형 경계(|dx|,|dy| = radius)까지 포함한다", () => {
    expect(hitTestPhotoHandle(small, 280, 1280, 30, W, H)).toBe("sw");
  });

  it("반경 밖이면 null", () => {
    expect(hitTestPhotoHandle(small, 500, 1000, 30, W, H)).toBeNull();
    expect(hitTestPhotoHandle(small, 281, 750, 30, W, H)).toBeNull();
  });

  it("핸들이 겹치면 가장 가까운 것", () => {
    // scale 0.02 → 40×40: 480~520 × 980~1020
    const tiny = photo(500, 500, { scale: 0.02 });
    expect(hitTestPhotoHandle(tiny, 515, 1015, 50, W, H)).toBe("se");
    expect(hitTestPhotoHandle(tiny, 483, 985, 50, W, H)).toBe("nw");
  });
});

describe("fontString / measureTextBox", () => {
  it("fontString은 캔버스 높이 대비 px와 CSS font-family 목록을 그대로 쓴다", () => {
    expect(fontString(text("a"), "'Gowun Dodum', 'Gowun Dodum Fallback'", H)).toBe(
      "100px 'Gowun Dodum', 'Gowun Dodum Fallback'",
    );
  });

  it("가장 긴 줄의 폭과 줄 수 * 1.2 높이를 반환한다", () => {
    const box = measureTextBox(fakeCtx(), text("a", { text: "ab\nabcdef" }), "Pretendard", W, H);
    expect(box.w).toBeCloseTo(6 * 100 * 0.5);
    expect(box.h).toBeCloseTo(2 * 100 * 1.2);
  });
});

describe("hitTestText", () => {
  const ctx = fakeCtx();

  it("텍스트 중심을 누르면 hit", () => {
    expect(hitTestText(ctx, [text("a")], FAMILIES, 500, 1000, W, H)).toBe("a");
  });

  it("박스 밖이면 null", () => {
    // 박스: 200 x 120, 중심 (500, 1000)
    expect(hitTestText(ctx, [text("a")], FAMILIES, 650, 1000, W, H)).toBeNull();
    expect(hitTestText(ctx, [], FAMILIES, 500, 1000, W, H)).toBeNull();
  });

  it("90도 회전하면 판정 영역도 회전한다", () => {
    const flat = [text("a")];
    const rotated = [text("a", { rotation: 90 })];
    // 가로로 90px 떨어진 점: 회전 전 hit(반폭 100), 회전 후 miss(반높이 60)
    expect(hitTestText(ctx, flat, FAMILIES, 590, 1000, W, H)).toBe("a");
    expect(hitTestText(ctx, rotated, FAMILIES, 590, 1000, W, H)).toBeNull();
    // 세로로 90px 떨어진 점: 회전 전 miss, 회전 후 hit
    expect(hitTestText(ctx, flat, FAMILIES, 500, 1090, W, H)).toBeNull();
    expect(hitTestText(ctx, rotated, FAMILIES, 500, 1090, W, H)).toBe("a");
  });

  it("겹치면 배열 마지막 텍스트가 우선", () => {
    expect(hitTestText(ctx, [text("a"), text("b")], FAMILIES, 500, 1000, W, H)).toBe("b");
  });
});

describe("textEditorBox", () => {
  // 미리보기 표시 크기 300 x 600 CSS px
  it("16px 이상이면 그대로: 측정 폭 + 커서 여유(좌우 2px), 텍스트 중심에 맞춘다", () => {
    // fontSize 0.05 * 600 = 30px, "abcd" → 60 x 36
    const box = textEditorBox(fakeCtx(), text("a"), "Pretendard", 300, 600);
    expect(box.fontSize).toBeCloseTo(30);
    expect(box.scale).toBe(1);
    expect(box.width).toBeCloseTo(64);
    expect(box.height).toBeCloseTo(36);
    expect(box.left).toBeCloseTo(150 - 32);
    expect(box.top).toBeCloseTo(300 - 18);
  });

  it("16px 미만이면 16px로 그리고 scale로 줄인다(iOS 입력란 자동 확대 방지)", () => {
    // fontSize 0.02 * 600 = 12px → 16px로 그린 뒤 0.75배. "abcd" → 32 x 19.2 (scale 전)
    const box = textEditorBox(fakeCtx(), text("a", { fontSize: 0.02 }), "Pretendard", 300, 600);
    expect(box.fontSize).toBeCloseTo(16);
    expect(box.scale).toBeCloseTo(0.75);
    expect(box.width).toBeCloseTo(36);
    expect(box.height).toBeCloseTo(19.2);
    // transform-origin이 가운데이므로 scale 전 박스의 중심이 텍스트 중심
    expect(box.left + box.width / 2).toBeCloseTo(150);
    expect(box.top + box.height / 2).toBeCloseTo(300);
  });
});
