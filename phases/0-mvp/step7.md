# Step 7: canvas-stage

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md` (Pointer Events 직접 구현, 정규화 좌표)
- `/docs/ARCHITECTURE.md`, `/docs/UI_GUIDE.md`
- `/src/types/editor.ts`, `/src/lib/devices.ts` (step 1)
- `/src/lib/reducer.ts`, `/src/lib/history.ts` (step 2 — 드래그는 첫 이동만 record:true)
- `/src/lib/render.ts`, `/src/lib/geometry.ts` (step 3)

## 작업

### 1. `src/lib/gestures.ts` (순수 함수)

```ts
// 화면 좌표 → 캔버스 정규화 좌표(0~1). rect는 캔버스 요소의 getBoundingClientRect 결과
export function clientToNorm(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): { x: number; y: number };

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number;

// 사진 드래그: 정규화 이동량(dx, dy)만큼 offset 이동 후 clampPhotoOffset 적용
export function dragPhoto(photo: PhotoLayer, dx: number, dy: number, canvasW: number, canvasH: number): Pick<PhotoLayer, 'offsetX' | 'offsetY'>;

// 핀치: 시작 거리 대비 현재 거리 비율로 scale 계산(1~5), 이후 offset clamp
export function pinchPhoto(startPhoto: PhotoLayer, startDist: number, currentDist: number, canvasW: number, canvasH: number): Pick<PhotoLayer, 'scale' | 'offsetX' | 'offsetY'>;

// 텍스트 드래그: 시작 위치 + 이동량, 0~1로 clamp
export function dragText(startX: number, startY: number, dx: number, dy: number): { x: number; y: number };
```

### 2. `src/components/CanvasStage.tsx` (`'use client'`)

```ts
interface CanvasStageProps {
  state: EditorState;
  photo: CanvasImageSource | null;
  fontFamilies: Record<FontId, string>;
  redrawKey?: number;   // 글꼴 로딩 완료 등 외부 사유로 다시 그릴 때 증가
  onAction: (action: EditorAction, record: boolean) => void;
}
```

동작:
- 부모 영역 안에서 기기 비율(width:height)을 유지하는 최대 크기로 캔버스를 표시한다(ResizeObserver). 캔버스 내부 해상도는 표시 크기 × devicePixelRatio.
- state/photo/크기가 바뀔 때마다 `renderWallpaper(..., { showGuides: true })`로 다시 그린다. `getContext('2d')`가 null(jsdom)이면 그리지 않고 에러 없이 넘어간다.
- 캔버스에 `touch-action: none`, `role="img"`, `aria-label="잠금화면 미리보기"`.
- 포인터 처리 (Pointer Events + setPointerCapture):
  - 포인터 1개로 텍스트 위를 누름 → `SELECT_TEXT`(record:false) 후 드래그 시 `UPDATE_TEXT {x,y}`
  - 포인터 1개로 빈 곳을 누름 → `SELECT_TEXT null`(record:false), 사진이 있으면 드래그 시 `UPDATE_PHOTO {offsetX, offsetY}`
  - 포인터 2개 → 사진 핀치 줌 `UPDATE_PHOTO {scale, offsetX, offsetY}` (텍스트 드래그 중이었다면 중단)
  - 한 제스처(누름~뗌)에서 **첫 번째 변경만 record:true, 나머지는 record:false** → undo 한 번에 제스처 하나가 취소된다.
  - PC: 사진 위 마우스 휠로 scale 조정(record:true, 연속 휠은 300ms 안이면 record:false).
- 제스처 시작 시점의 photo/text 값을 기준으로 계산한다(누적 오차 방지).

### 3. 테스트 (먼저 작성)

- `src/lib/gestures.test.ts`: clientToNorm 경계, dragPhoto가 clamp됨, pinchPhoto scale 1~5 제한(2배 거리 → scale 2배), dragText 0~1 clamp
- `src/components/CanvasStage.test.tsx`: Testing Library로 렌더해서 aria-label 캔버스가 있고 getContext가 null이어도 에러 없음. `fireEvent.pointerDown/Move/Up`으로 빈 곳 드래그 시 onAction이 `SELECT_TEXT null`(false) → `UPDATE_PHOTO`(true) → `UPDATE_PHOTO`(false) 순으로 호출되는지 (사진 있는 state, getBoundingClientRect 목킹)

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- `hammerjs`, `@use-gesture/react` 등 제스처 라이브러리를 추가하지 마라. 이유: CLAUDE.md 규칙.
- 이 컴포넌트 안에서 reducer/history 상태를 들고 있지 마라. 이유: 상태는 step 9의 Editor가 소유하고, 여기서는 액션만 올려 보낸다.
- 픽셀 좌표를 액션에 담지 마라. 이유: CLAUDE.md CRITICAL — 정규화 값만.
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
