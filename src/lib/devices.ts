import type { Device, DeviceGuides } from "@/types/editor";

// 가이드 영역은 근사값, 실제 기기에서 확인 필요.
// 모든 기종에 같은 정규화 좌표(0~1)를 쓴다.
const GUIDES: DeviceGuides = {
  clock: { x: 0.1, y: 0.11, w: 0.8, h: 0.17 },
  widgets: { x: 0.1, y: 0.29, w: 0.8, h: 0.08 },
  bottomButtons: [
    { x: 0.08, y: 0.88, w: 0.16, h: 0.07 },
    { x: 0.76, y: 0.88, w: 0.16, h: 0.07 },
  ],
};

function device(id: string, name: string, width: number, height: number): Device {
  return { id, name, width, height, guides: GUIDES };
}

export const DEVICES: Device[] = [
  device("iphone-13-mini", "iPhone 13 mini", 1080, 2340),
  device("iphone-14", "iPhone 13 / 13 Pro / 14 / 16e", 1170, 2532),
  device("iphone-14-plus", "iPhone 13 Pro Max / 14 Plus", 1284, 2778),
  device("iphone-15", "iPhone 14 Pro / 15 / 15 Pro / 16", 1179, 2556),
  device("iphone-15-pro-max", "iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus", 1290, 2796),
  device("iphone-17", "iPhone 16 Pro / 17 / 17 Pro", 1206, 2622),
  device("iphone-air", "iPhone Air", 1260, 2736),
  device("iphone-17-pro-max", "iPhone 16 Pro Max / 17 Pro Max", 1320, 2868),
];

export const DEFAULT_DEVICE_ID = "iphone-15";

export function getDevice(id: string): Device {
  return DEVICES.find((d) => d.id === id) ?? DEVICES.find((d) => d.id === DEFAULT_DEVICE_ID)!;
}

export function nearestDevice(screenWidth: number, screenHeight: number, dpr: number): Device {
  // NaN은 `> 0` 비교에서 false이므로 함께 걸러진다.
  if (!(screenWidth > 0 && screenHeight > 0 && dpr > 0)) return getDevice(DEFAULT_DEVICE_ID);

  const a = screenWidth * dpr;
  const b = screenHeight * dpr;
  const w = Math.min(a, b);
  const h = Math.max(a, b);

  let best = DEVICES[0];
  let bestDiff = Infinity;
  for (const d of DEVICES) {
    const diff = Math.abs(d.width - w) + Math.abs(d.height - h);
    if (diff < bestDiff) {
      best = d;
      bestDiff = diff;
    }
  }
  return best;
}
