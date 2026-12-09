import type { DeviceGuides, EditorState, FontId, NormRect, TextLayer } from "@/types/editor";
import { getDevice } from "./devices";
import {
  LINE_HEIGHT,
  measureTextBox,
  photoDrawRect,
  photoHandlePoints,
  visiblePhotoRect,
  type PxRect,
} from "./geometry";

export interface RenderOptions {
  width: number; // 캔버스 px
  height: number;
  photo: CanvasImageSource | null; // 디코딩된 사진. state.photo가 있어도 null이면 사진을 그리지 않는다
  fontFamilies: Record<FontId, string>; // FontId → 실제 CSS font-family 문자열
  showGuides: boolean; // 미리보기 true, 내보내기 false
}

const GLASS_FILL = "rgba(255,255,255,0.15)";
const GLASS_STROKE = "rgba(255,255,255,0.45)";
const SELECTION_COLOR = "#2997ff";

// 미리보기·내보내기 공용 렌더 함수. 차이는 options.showGuides 뿐이다.
export function renderWallpaper(ctx: CanvasRenderingContext2D, state: EditorState, options: RenderOptions): void {
  const { width: W, height: H } = options;

  ctx.fillStyle = state.backgroundColor;
  ctx.fillRect(0, 0, W, H);

  if (state.photo && options.photo) {
    const r = photoDrawRect(state.photo, W, H);
    ctx.drawImage(options.photo, r.x, r.y, r.w, r.h);
  }

  for (const t of state.texts) {
    drawText(ctx, t, options.fontFamilies[t.fontId], W, H);
  }

  if (!options.showGuides) return;

  const lineWidth = Math.max(1, H * 0.0015);
  drawGlassGuides(ctx, getDevice(state.deviceId).guides, W, H, lineWidth);

  // 사진 크기 핸들: 텍스트가 선택되지 않았을 때만 (선택 박스와 겹치지 않게)
  if (state.photo && options.photo && state.selectedTextId === null) {
    const v = visiblePhotoRect(state.photo, W, H);
    const size = W * 0.035;
    ctx.save();
    ctx.strokeStyle = SELECTION_COLOR;
    ctx.lineWidth = Math.max(1, W * 0.004);
    ctx.strokeRect(v.x, v.y, v.w, v.h);
    ctx.fillStyle = "#ffffff";
    for (const p of Object.values(photoHandlePoints(state.photo, W, H))) {
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    ctx.restore();
  }

  const selected = state.texts.find((t) => t.id === state.selectedTextId);
  if (selected) {
    const { w, h } = measureTextBox(ctx, selected, options.fontFamilies[selected.fontId], W, H);
    ctx.save();
    ctx.translate(selected.x * W, selected.y * H);
    ctx.rotate((selected.rotation * Math.PI) / 180);
    ctx.strokeStyle = SELECTION_COLOR;
    ctx.lineWidth = lineWidth * 1.5;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

function toPx(r: NormRect, W: number, H: number): PxRect {
  return { x: r.x * W, y: r.y * H, w: r.w * W, h: r.h * H };
}

// iOS 잠금화면의 유리 요소처럼: 시계·위젯은 둥근 사각형, 하단 버튼은 원.
// 모양대로 clip한 뒤 그 아래 지금까지 그린 캔버스를 흐리게 다시 그리고 반투명하게 덮는다.
// ctx.filter를 지원하지 않는 브라우저에서는 흐림 없이 반투명 채우기만 보인다.
function drawGlassGuides(ctx: CanvasRenderingContext2D, guides: DeviceGuides, W: number, H: number, lineWidth: number) {
  const blur = H * 0.008;
  const radius = W * 0.05;
  ctx.save();
  ctx.fillStyle = GLASS_FILL;
  ctx.strokeStyle = GLASS_STROKE;
  ctx.lineWidth = lineWidth;
  for (const g of [guides.clock, guides.widgets]) {
    const r = toPx(g, W, H);
    drawGlass(ctx, r, blur, W, H, () => ctx.roundRect(r.x, r.y, r.w, r.h, radius));
  }
  for (const g of guides.bottomButtons) {
    const r = toPx(g, W, H);
    drawGlass(ctx, r, blur, W, H, () => ctx.arc(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) / 2, 0, Math.PI * 2));
  }
  ctx.restore();
}

function drawGlass(
  ctx: CanvasRenderingContext2D,
  r: PxRect,
  blur: number,
  W: number,
  H: number,
  addPath: () => void,
) {
  ctx.beginPath();
  addPath();
  ctx.save();
  ctx.clip();
  // 가장자리까지 자연스럽게 흐려지도록 blur 2배만큼 넓힌 영역만 복사한다(전체 캔버스를 흐리면 느리다)
  const pad = blur * 2;
  const x = Math.max(0, r.x - pad);
  const y = Math.max(0, r.y - pad);
  const w = Math.min(W, r.x + r.w + pad) - x;
  const h = Math.min(H, r.y + r.h + pad) - y;
  ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(ctx.canvas, x, y, w, h, x, y, w, h);
  ctx.filter = "none";
  ctx.fill();
  ctx.restore();
  ctx.stroke();
}

function drawText(ctx: CanvasRenderingContext2D, t: TextLayer, fontFamily: string, W: number, H: number): void {
  const fontPx = t.fontSize * H;
  const lineH = fontPx * LINE_HEIGHT;
  const lines = t.text.split("\n");
  // measureTextBox가 ctx.font도 설정한다
  const { w, h } = measureTextBox(ctx, t, fontFamily, W, H);
  const x = t.align === "left" ? -w / 2 : t.align === "right" ? w / 2 : 0;

  ctx.save();
  ctx.translate(t.x * W, t.y * H);
  ctx.rotate((t.rotation * Math.PI) / 180);
  ctx.textAlign = t.align;
  ctx.textBaseline = "middle";

  if (t.stroke.enabled) {
    ctx.lineJoin = "round";
    ctx.lineWidth = fontPx * t.stroke.width * 2;
    ctx.strokeStyle = t.stroke.color;
    lines.forEach((line, i) => ctx.strokeText(line, x, -h / 2 + lineH * (i + 0.5)));
  }

  if (t.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = fontPx * 0.15;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = fontPx * 0.05;
  }

  ctx.fillStyle = t.color;
  lines.forEach((line, i) => ctx.fillText(line, x, -h / 2 + lineH * (i + 0.5)));
  ctx.restore();
}
