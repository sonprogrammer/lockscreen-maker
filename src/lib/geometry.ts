import type { FontId, PhotoLayer, TextLayer } from "@/types/editor";

export interface PxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const LINE_HEIGHT = 1.2;

// 사진 scale 범위 (1 = cover). 범위는 여기서만 정의한다.
export const PHOTO_SCALE_MIN = 0.2;
export const PHOTO_SCALE_MAX = 5;

// 사진을 캔버스에 cover로 맞춘 뒤 scale·offset을 적용한 그리기 영역(px)
export function photoDrawRect(photo: PhotoLayer, canvasW: number, canvasH: number): PxRect {
  const cover = Math.max(canvasW / photo.naturalWidth, canvasH / photo.naturalHeight);
  const w = photo.naturalWidth * cover * photo.scale;
  const h = photo.naturalHeight * cover * photo.scale;
  return {
    x: (canvasW - w) / 2 + photo.offsetX * canvasW,
    y: (canvasH - h) / 2 + photo.offsetY * canvasH,
    w,
    h,
  };
}

export type PhotoCorner = "nw" | "ne" | "sw" | "se";

// 캔버스에 보이는 사진 영역(px) = photoDrawRect ∩ 캔버스
export function visiblePhotoRect(photo: PhotoLayer, canvasW: number, canvasH: number): PxRect {
  const r = photoDrawRect(photo, canvasW, canvasH);
  const x = Math.max(0, r.x);
  const y = Math.max(0, r.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(canvasW, r.x + r.w) - x),
    h: Math.max(0, Math.min(canvasH, r.y + r.h) - y),
  };
}

// 보이는 사진 영역의 네 모서리(px). 크기 핸들 위치
export function photoHandlePoints(
  photo: PhotoLayer,
  canvasW: number,
  canvasH: number,
): Record<PhotoCorner, { x: number; y: number }> {
  const { x, y, w, h } = visiblePhotoRect(photo, canvasW, canvasH);
  return {
    nw: { x, y },
    ne: { x: x + w, y },
    sw: { x, y: y + h },
    se: { x: x + w, y: y + h },
  };
}

// (px, py)가 핸들 정사각형(|dx|,|dy| ≤ radiusPx) 안이면 그 모서리. 여러 개면 가장 가까운 것, 없으면 null
export function hitTestPhotoHandle(
  photo: PhotoLayer,
  px: number,
  py: number,
  radiusPx: number,
  canvasW: number,
  canvasH: number,
): PhotoCorner | null {
  const points = photoHandlePoints(photo, canvasW, canvasH);
  let best: PhotoCorner | null = null;
  let bestDist = Infinity;
  for (const corner of Object.keys(points) as PhotoCorner[]) {
    const dx = px - points[corner].x;
    const dy = py - points[corner].y;
    if (Math.abs(dx) > radiusPx || Math.abs(dy) > radiusPx) continue;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      best = corner;
      bestDist = d;
    }
  }
  return best;
}

// 축마다: 사진이 캔버스 이상이면 빈 공간이 생기지 않게, 작으면 사진이 캔버스 밖으로 나가지 않게 offset을 보정한 값
export function clampPhotoOffset(
  photo: PhotoLayer,
  canvasW: number,
  canvasH: number,
): { offsetX: number; offsetY: number } {
  const { w, h } = photoDrawRect(photo, canvasW, canvasH);
  const maxX = Math.abs(w - canvasW) / (2 * canvasW);
  const maxY = Math.abs(h - canvasH) / (2 * canvasH);
  return {
    offsetX: Math.min(maxX, Math.max(-maxX, photo.offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, photo.offsetY)),
  };
}

// fontFamily는 CSS font-family 목록(next/font의 style.fontFamily처럼 따옴표 포함)을 그대로 받는다
export function fontString(layer: TextLayer, fontFamily: string, canvasH: number): string {
  return `${layer.fontSize * canvasH}px ${fontFamily}`;
}

// 텍스트 박스 크기(px, 회전 전). 줄마다 폭을 재고 줄 높이는 fontSizePx * 1.2
// canvasW는 현재 쓰지 않지만 좌표계 인자를 통일하기 위해 받는다.
export function measureTextBox(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  fontFamily: string,
  canvasW: number,
  canvasH: number,
): { w: number; h: number } {
  ctx.font = fontString(layer, fontFamily, canvasH);
  const lines = layer.text.split("\n");
  const w = Math.max(...lines.map((line) => ctx.measureText(line).width));
  return { w, h: lines.length * layer.fontSize * canvasH * LINE_HEIGHT };
}

// (px, py)에 있는 가장 위(배열 마지막 쪽) 텍스트 id. 회전을 고려한다. 없으면 null
export function hitTestText(
  ctx: CanvasRenderingContext2D,
  texts: TextLayer[],
  fontFamilies: Record<FontId, string>,
  px: number,
  py: number,
  canvasW: number,
  canvasH: number,
): string | null {
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    const { w, h } = measureTextBox(ctx, t, fontFamilies[t.fontId], canvasW, canvasH);
    // 점을 텍스트 중심 기준 로컬 좌표로 옮긴 뒤 회전을 되돌린다
    const dx = px - t.x * canvasW;
    const dy = py - t.y * canvasH;
    const rad = (t.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return t.id;
  }
  return null;
}

const EDITOR_MIN_FONT_PX = 16; // iOS Safari는 16px 미만 입력란에 포커스하면 화면을 확대한다
export const EDITOR_CARET_PAD = 2; // 줄 끝 커서가 잘리지 않도록 좌우에 두는 여유(px)

// 캔버스 위 텍스트 직접 편집용 <textarea> 배치. displayW·displayH는 미리보기의 CSS px 크기.
// 글자가 16px 미만이면 16px로 그리고 scale로 줄인다. left·top·width·height는 scale 전 값이고,
// transform-origin이 가운데이므로 박스 중심이 텍스트 중심과 같다. 회전은 layer.rotation을 그대로 쓴다.
export function textEditorBox(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  fontFamily: string,
  displayW: number,
  displayH: number,
): { left: number; top: number; width: number; height: number; fontSize: number; scale: number } {
  const displayFont = layer.fontSize * displayH;
  const scale = Math.min(1, displayFont / EDITOR_MIN_FONT_PX);
  const { w, h } = measureTextBox(ctx, layer, fontFamily, displayW / scale, displayH / scale);
  const width = w + EDITOR_CARET_PAD * 2;
  return {
    left: layer.x * displayW - width / 2,
    top: layer.y * displayH - h / 2,
    width,
    height: h,
    fontSize: displayFont / scale,
    scale,
  };
}
