import { describe, expect, it } from "vitest";
import type { NormRect } from "@/types/editor";
import { DEFAULT_DEVICE_ID, DEVICES, getDevice, nearestDevice } from "./devices";

function inUnitRange(r: NormRect): boolean {
  return r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1 && r.y + r.h <= 1;
}

describe("DEVICES", () => {
  it("id가 모두 고유하고 세로 해상도(width < height)다", () => {
    const ids = DEVICES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DEVICES) expect(d.width).toBeLessThan(d.height);
  });

  it("모든 가이드 rect가 0~1 범위 안이다", () => {
    for (const d of DEVICES) {
      const { clock, widgets, bottomButtons } = d.guides;
      expect(bottomButtons).toHaveLength(2);
      for (const r of [clock, widgets, ...bottomButtons]) expect(inUnitRange(r)).toBe(true);
    }
  });

  it("기본 기기가 목록에 있다", () => {
    expect(DEFAULT_DEVICE_ID).toBe("iphone-15");
    expect(DEVICES.some((d) => d.id === DEFAULT_DEVICE_ID)).toBe(true);
  });
});

describe("getDevice", () => {
  it("id로 기기를 찾는다", () => {
    expect(getDevice("iphone-air").width).toBe(1260);
  });

  it("없는 id면 기본 기기를 반환한다", () => {
    expect(getDevice("없는-id").id).toBe(DEFAULT_DEVICE_ID);
  });
});

describe("nearestDevice", () => {
  it("세로 화면에서 가장 가까운 기기를 찾는다", () => {
    expect(nearestDevice(393, 852, 3).id).toBe("iphone-15");
    expect(nearestDevice(440, 956, 3).id).toBe("iphone-17-pro-max");
  });

  it("가로 모드면 짧은 변을 width로 본다", () => {
    expect(nearestDevice(852, 393, 3).id).toBe("iphone-15");
  });

  it("0 이하·NaN 인자면 기본 기기를 반환한다", () => {
    expect(nearestDevice(0, 0, 0).id).toBe(DEFAULT_DEVICE_ID);
    expect(nearestDevice(NaN, 852, 3).id).toBe(DEFAULT_DEVICE_ID);
    expect(nearestDevice(393, -1, 3).id).toBe(DEFAULT_DEVICE_ID);
  });
});
