# Step 3: render-engine

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md` (CRITICAL: 미리보기와 내보내기는 같은 렌더 함수)
- `/docs/ARCHITECTURE.md` (패턴, 데이터 흐름)
- `/docs/UI_GUIDE.md` (가이드 오버레이 색, 포인트 색)
- `/src/types/editor.ts`, `/src/lib/devices.ts` (step 1)
- `/src/lib/reducer.ts` (step 2, `createDefaultText` 등 테스트 픽스처에 활용)

## 작업

### 1. `src/lib/geometry.ts`

```ts
export interface PxRect { x: number; y: number; w: number; h: number }

// 사진을 캔버스에 cover로 맞춘 뒤 scale·offset을 적용한 그리기 영역(px)
export function photoDrawRect(photo: PhotoLayer, canvasW: number, canvasH: number): PxRect;

// 사진이 캔버스 밖으로 밀려 빈 공간이 생기지 않도록 offset을 보정한 값
export function clampPhotoOffset(photo: PhotoLayer, canvasW: number, canvasH: number): { offsetX: number; offsetY: number };

// 텍스트 박스 크기(px, 회전 전). ctx.measureText로 줄마다 폭을 재고 줄 높이는 fontSizePx * 1.2
export function measureTextBox(ctx: CanvasRenderingContext2D, layer: TextLayer, fontFamily: string, canvasW: number, canvasH: number): { w: number; h: number };

// (px, py)에 있는 가장 위(배열 마지막 쪽) 텍스트 id. 회전을 고려한다. 없으면 null
export function hitTestText(ctx: CanvasRenderingContext2D, texts: TextLayer[], fontFamilies: Record<FontId, string>, px: number, py: number, canvasW: number, canvasH: number): string | null;

export function fontString(layer: TextLayer, fontFamily: string, canvasH: number): string; // 예: `128px "Pretendard"`
```

### 2. `src/lib/render.ts`

```ts
export interface RenderOptions {
  width: number;                       // 캔버스 px
  height: number;
  photo: CanvasImageSource | null;     // 디코딩된 사진. state.photo가 있어도 null이면 사진을 그리지 않는다
  fontFamilies: Record<FontId, string>;// FontId → 실제 CSS font-family 문자열
  showGuides: boolean;                 // 미리보기 true, 내보내기 false
}

export function renderWallpaper(ctx: CanvasRenderingContext2D, state: EditorState, options: RenderOptions): void;
```

그리기 순서:
1. 전체를 `#000000`으로 채운다.
2. 사진: `photoDrawRect` 영역에 drawImage.
3. 텍스트: 배열 순서대로. 각 텍스트마다 save → 중심(x·W, y·H)으로 translate → rotate → 여러 줄을 박스 중심 기준으로 배치(align 반영) → 외곽선(stroke.enabled면 `lineJoin='round'`, `lineWidth = fontSizePx * stroke.width * 2`로 strokeText 먼저) → 그림자(shadow면 `rgba(0,0,0,0.5)`, blur fontSizePx*0.15, offsetY fontSizePx*0.05) → fillText → restore.
4. `showGuides`일 때만: 기기 가이드 영역(`getDevice(state.deviceId).guides`)을 `rgba(255,255,255,0.12)` 채움 + 점선 테두리로, 선택된 텍스트에 `#f59e0b` 테두리(회전 반영)를 그린다.

### 3. 테스트 (먼저 작성)

`src/lib/geometry.test.ts`, `src/lib/render.test.ts`:
- jsdom에는 캔버스 구현이 없다. 호출을 배열에 기록하는 **가짜 ctx 객체**를 테스트 파일 안에 직접 만든다(`measureText`는 `글자수 * fontSizePx * 0.5` 폭 반환 등).
- photoDrawRect: 가로 사진/세로 사진 각각 cover 결과가 캔버스를 덮는지, scale 2에서 크기 2배
- clampPhotoOffset: 큰 offset이 빈 공간 없는 범위로 줄어드는지
- hitTestText: 중심 hit, 박스 밖 miss, 90도 회전 시 판정 변화, 겹칠 때 마지막 텍스트 우선
- renderWallpaper: showGuides=false면 가이드·선택 테두리 관련 호출이 없음(예: setLineDash 미호출), photo null이면 drawImage 미호출, stroke.enabled면 strokeText가 fillText보다 먼저

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- 미리보기 전용 렌더 함수를 따로 만들지 마라. 이유: CLAUDE.md CRITICAL — 결과물과 미리보기가 달라진다. 차이는 `showGuides`로만 둔다.
- `canvas`, `jest-canvas-mock`, `vitest-canvas-mock` 같은 패키지를 추가하지 마라. 이유: 의존성 최소화. 가짜 ctx로 충분하다.
- render.ts에서 글꼴 로딩·IndexedDB·DOM 조회를 하지 마라. 이유: 순수하게 받은 값만 그린다. 로딩은 호출하는 쪽 책임이다.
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
