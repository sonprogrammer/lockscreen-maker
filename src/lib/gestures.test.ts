import { describe, expect, it } from "vitest";
import type { PhotoLayer } from "@/types/editor";
import { clientToNorm, distance, dragPhoto, dragText, pinchPhoto, resizePhotoByHandle } from "./gestures";
import { PHOTO_SCALE_MAX, PHOTO_SCALE_MIN, clampPhotoOffset } from "./geometry";

const W = 1000;
const H = 2000;

// 정사각형 사진은 1000×2000 캔버스에서 cover 시 2000×2000 → 가로로 ±0.5까지 이동 가능, 세로는 0
function photo(patch: Partial<PhotoLayer> = {}): PhotoLayer {
  return { blobKey: "p", naturalWidth: 500, naturalHeight: 500, scale: 1, offsetX: 0, offsetY: 0, ...patch };
}

describe("clientToNorm", () => {
  const rect = { left: 10, top: 20, width: 100, height: 200 };

  it("캔버스 좌상단은 (0,0), 우하단은 (1,1)", () => {
    expect(clientToNorm(10, 20, rect)).toEqual({ x: 0, y: 0 });
    expect(clientToNorm(110, 220, rect)).toEqual({ x: 1, y: 1 });
  });

  it("가운데는 (0.5,0.5)", () => {
    expect(clientToNorm(60, 120, rect)).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("distance", () => {
  it("두 점 사이 거리", () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe("dragPhoto", () => {
  it("이동량만큼 offset을 옮긴다", () => {
    expect(dragPhoto(photo(), 0.2, 0, W, H)).toEqual({ offsetX: 0.2, offsetY: 0 });
  });

  it("빈 공간이 생기지 않게 clamp한다", () => {
    expect(dragPhoto(photo(), 0.9, 0.3, W, H)).toEqual({ offsetX: 0.5, offsetY: 0 });
    const r = dragPhoto(photo(), -0.9, -0.3, W, H);
    expect(r.offsetX).toBe(-0.5);
    expect(r.offsetY).toBeCloseTo(0);
  });
});

describe("pinchPhoto", () => {
  it("거리가 2배면 scale도 2배", () => {
    expect(pinchPhoto(photo({ scale: 1.5 }), 100, 200, W, H).scale).toBe(3);
  });

  it("scale은 PHOTO_SCALE_MIN~PHOTO_SCALE_MAX로 제한한다", () => {
    expect(pinchPhoto(photo({ scale: 2 }), 100, 1000, W, H).scale).toBe(PHOTO_SCALE_MAX);
    expect(pinchPhoto(photo({ scale: 2 }), 100, 1, W, H).scale).toBe(PHOTO_SCALE_MIN);
  });

  it("cover(1)보다 작게 줄일 수 있다", () => {
    expect(pinchPhoto(photo({ scale: 1 }), 200, 100, W, H).scale).toBe(0.5);
  });

  it("축소 후 offset을 clamp한다", () => {
    // scale 2에서 offsetX 1.0은 허용(±1.5), scale 1로 줄면 ±0.5
    const r = pinchPhoto(photo({ scale: 2, offsetX: 1, offsetY: 0.4 }), 200, 100, W, H);
    expect(r).toEqual({ scale: 1, offsetX: 0.5, offsetY: 0 });
  });
});

describe("resizePhotoByHandle", () => {
  // 사진 중심은 offset 0이면 캔버스 중심 (500, 1000)
  it("바깥으로 끌면 커진다 (거리 비율만큼)", () => {
    const r = resizePhotoByHandle(photo({ scale: 1 }), { x: 600, y: 1000 }, { x: 700, y: 1000 }, W, H);
    expect(r.scale).toBe(2);
  });

  it("안으로 끌면 작아진다", () => {
    const r = resizePhotoByHandle(photo({ scale: 1 }), { x: 500, y: 1200 }, { x: 500, y: 1100 }, W, H);
    expect(r.scale).toBe(0.5);
  });

  it("거리를 px로 재므로 가로·세로 감도가 같다", () => {
    const a = resizePhotoByHandle(photo(), { x: 600, y: 1000 }, { x: 650, y: 1000 }, W, H);
    const b = resizePhotoByHandle(photo(), { x: 500, y: 1100 }, { x: 500, y: 1150 }, W, H);
    expect(a.scale).toBeCloseTo(b.scale);
  });

  it("중심은 시작 사진의 그리기 영역 중심이다", () => {
    // offsetX 0.2 → 중심 x 700
    const r = resizePhotoByHandle(photo({ scale: 2, offsetX: 0.2 }), { x: 800, y: 1000 }, { x: 900, y: 1000 }, W, H);
    expect(r.scale).toBe(4);
  });

  it("최소/최대에서 멈춘다", () => {
    expect(resizePhotoByHandle(photo(), { x: 510, y: 1000 }, { x: 1000, y: 2000 }, W, H).scale).toBe(PHOTO_SCALE_MAX);
    expect(resizePhotoByHandle(photo(), { x: 1000, y: 2000 }, { x: 501, y: 1000 }, W, H).scale).toBe(PHOTO_SCALE_MIN);
  });

  it("시작 거리가 0이면 비율 1", () => {
    const r = resizePhotoByHandle(photo({ scale: 1.5 }), { x: 500, y: 1000 }, { x: 900, y: 1500 }, W, H);
    expect(r.scale).toBe(1.5);
  });

  it("결과 offset은 clamp 범위 안이다", () => {
    const start = photo({ scale: 2, offsetX: 1, offsetY: 0.4 });
    // 중심 (1500, 1800) — 거리 절반으로 줄이면 scale 1
    const r = resizePhotoByHandle(start, { x: 1500, y: 2000 }, { x: 1500, y: 1900 }, W, H);
    expect(r.scale).toBe(1);
    expect(r).toEqual({ scale: 1, ...clampPhotoOffset({ ...start, ...r }, W, H) });
    expect(r).toEqual({ scale: 1, offsetX: 0.5, offsetY: 0 });
  });
});

describe("dragText", () => {
  it("시작 위치 + 이동량", () => {
    const r = dragText(0.5, 0.5, 0.1, -0.2);
    expect(r.x).toBeCloseTo(0.6);
    expect(r.y).toBeCloseTo(0.3);
  });

  it("0~1로 clamp한다", () => {
    expect(dragText(0.5, 0.5, 1, -1)).toEqual({ x: 1, y: 0 });
  });
});
