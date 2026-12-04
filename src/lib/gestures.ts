import type { PhotoLayer } from "@/types/editor";
import { PHOTO_SCALE_MAX, PHOTO_SCALE_MIN, clampPhotoOffset } from "./geometry";

interface Point {
  x: number;
  y: number;
}

// 화면 좌표 → 캔버스 정규화 좌표. 캔버스 밖이면 0~1을 벗어날 수 있다(드래그 이동량 계산용)
export function clientToNorm(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): Point {
  return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

// dx·dy는 캔버스 너비·높이 대비 비율이라 offsetX·offsetY와 단위가 같다
export function dragPhoto(
  photo: PhotoLayer,
  dx: number,
  dy: number,
  canvasW: number,
  canvasH: number,
): Pick<PhotoLayer, "offsetX" | "offsetY"> {
  return clampPhotoOffset({ ...photo, offsetX: photo.offsetX + dx, offsetY: photo.offsetY + dy }, canvasW, canvasH);
}

export function pinchPhoto(
  startPhoto: PhotoLayer,
  startDist: number,
  currentDist: number,
  canvasW: number,
  canvasH: number,
): Pick<PhotoLayer, "scale" | "offsetX" | "offsetY"> {
  const ratio = startDist > 0 ? currentDist / startDist : 1;
  const scale = clamp(startPhoto.scale * ratio, PHOTO_SCALE_MIN, PHOTO_SCALE_MAX);
  return { scale, ...clampPhotoOffset({ ...startPhoto, scale }, canvasW, canvasH) };
}

export function dragText(startX: number, startY: number, dx: number, dy: number): Point {
  return { x: clamp(startX + dx, 0, 1), y: clamp(startY + dy, 0, 1) };
}
