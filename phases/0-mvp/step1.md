# Step 1: core-types

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/ARCHITECTURE.md`
- `/docs/ADR.md` (특히 ADR-004)
- `/package.json`, `/tsconfig.json`, `/vitest.config.ts` (step 0에서 생성)

## 작업

### 1. `src/types/editor.ts`

아래 타입을 정의하고 export한다. **모든 좌표·크기는 캔버스 기준 정규화 값(0~1)**이다(CLAUDE.md CRITICAL).

```ts
export interface NormRect { x: number; y: number; w: number; h: number } // 좌상단 기준, 0~1

export interface DeviceGuides {
  clock: NormRect;          // 날짜 + 큰 시계
  widgets: NormRect;        // 시계 아래 위젯 줄
  bottomButtons: NormRect[]; // 손전등·카메라 버튼 (2개)
}

export interface Device {
  id: string;        // kebab-case
  name: string;      // 표시용, 같은 해상도의 기종 묶음 (예: "iPhone 16 Pro / 17 / 17 Pro")
  width: number;     // 물리 픽셀
  height: number;
  guides: DeviceGuides;
}

export interface PhotoLayer {
  blobKey: string;       // IndexedDB 사진 Blob 키
  naturalWidth: number;
  naturalHeight: number;
  scale: number;         // 1 = 캔버스를 꽉 채우는 cover 크기, 1 이상
  offsetX: number;       // cover 위치 기준 중심 이동량, 캔버스 너비 대비 비율
  offsetY: number;       // 캔버스 높이 대비 비율
}

export type FontId = 'pretendard' | 'nanum-myeongjo' | 'nanum-pen' | 'gowun-dodum' | 'black-han-sans';

export interface TextLayer {
  id: string;
  text: string;          // 줄바꿈(\n) 허용
  fontId: FontId;
  fontSize: number;      // 캔버스 높이 대비 비율 (예: 0.04)
  color: string;         // #rrggbb
  x: number;             // 텍스트 박스 중심, 0~1
  y: number;
  rotation: number;      // 도(degree), -180~180
  align: 'left' | 'center' | 'right';
  shadow: boolean;
  stroke: { enabled: boolean; color: string; width: number }; // width: fontSize 대비 비율 (예: 0.08)
}

export interface EditorState {
  deviceId: string;
  photo: PhotoLayer | null;
  texts: TextLayer[];
  selectedTextId: string | null;
}
```

### 2. `src/lib/devices.ts`

```ts
export const DEVICES: Device[];
export const DEFAULT_DEVICE_ID: string;           // 'iphone-15'
export function getDevice(id: string): Device;    // 없는 id면 DEFAULT_DEVICE_ID 기기를 반환
export function nearestDevice(screenWidth: number, screenHeight: number, dpr: number): Device;
```

DEVICES는 해상도별로 한 항목씩, 아래 순서로 둔다 (id / name / width×height):

| id | name | 해상도 |
|----|------|--------|
| `iphone-13-mini` | iPhone 13 mini | 1080×2340 |
| `iphone-14` | iPhone 13 / 13 Pro / 14 / 16e | 1170×2532 |
| `iphone-14-plus` | iPhone 13 Pro Max / 14 Plus | 1284×2778 |
| `iphone-15` | iPhone 14 Pro / 15 / 15 Pro / 16 | 1179×2556 |
| `iphone-15-pro-max` | iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus | 1290×2796 |
| `iphone-17` | iPhone 16 Pro / 17 / 17 Pro | 1206×2622 |
| `iphone-air` | iPhone Air | 1260×2736 |
| `iphone-17-pro-max` | iPhone 16 Pro Max / 17 Pro Max | 1320×2868 |

가이드 영역은 **근사값**이며 모든 기종에 같은 정규화 값을 쓴다. 파일 상단 주석에 "근사값, 실제 기기에서 확인 필요"라고 적는다.
- clock: `{ x: 0.1, y: 0.11, w: 0.8, h: 0.17 }`
- widgets: `{ x: 0.1, y: 0.29, w: 0.8, h: 0.08 }`
- bottomButtons: `[{ x: 0.08, y: 0.88, w: 0.16, h: 0.07 }, { x: 0.76, y: 0.88, w: 0.16, h: 0.07 }]`

`nearestDevice`: `screenWidth*dpr`, `screenHeight*dpr`를 물리 해상도로 보고(가로 모드면 짧은 변을 width로) 픽셀 차이 합이 가장 작은 기기를 반환한다. 인자가 0 이하·NaN이면 기본 기기를 반환한다.

### 3. 테스트 `src/lib/devices.test.ts` (먼저 작성)

- 모든 DEVICES id가 고유하고 width < height
- 모든 가이드 rect가 0~1 범위 안
- `getDevice('없는-id')` → 기본 기기
- `nearestDevice(393, 852, 3)` → `iphone-15`, `nearestDevice(440, 956, 3)` → `iphone-17-pro-max`, `nearestDevice(852, 393, 3)`(가로) → `iphone-15`, `nearestDevice(0, 0, 0)` → 기본 기기

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- 타입 필드 이름이나 단위(정규화 비율)를 바꾸지 마라. 이유: 이후 step(reducer, render, persist)이 이 계약을 그대로 사용한다.
- 가이드 영역을 픽셀 값으로 정의하지 마라. 이유: CLAUDE.md CRITICAL — 정규화 좌표만 쓴다.
- `window`/`navigator`를 devices.ts에서 직접 읽지 마라. 이유: 순수 함수로 테스트하고, 브라우저 값은 호출하는 쪽이 넘긴다.
- 기존 테스트를 깨뜨리지 마라.

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - ARCHITECTURE.md 디렉토리 구조를 따르는가?
   - ADR 기술 스택을 벗어나지 않았는가?
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가?
3. 결과에 따라 `phases/0-mvp/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (생성한 파일, 공개한 함수/타입 이름, 다음 step이 알아야 할 결정)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 (API 키, 외부 인증, 수동 설정 등) → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단
