# Step 1: photo-handles

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/UI_GUIDE.md` (색상 표의 `#2997ff`, "사진 크기 핸들" 절)
- `/src/types/editor.ts`
- `/src/lib/geometry.ts`, `/src/lib/geometry.test.ts` (step 0에서 `PHOTO_SCALE_MIN/MAX`, `clampPhotoOffset` 규칙 변경)
- `/src/lib/gestures.ts`, `/src/lib/gestures.test.ts` (`pinchPhoto` — 비율로 scale을 바꾸는 방식)
- `/src/lib/render.ts`, `/src/lib/render.test.ts` (가짜 ctx 테스트 방식, 선택 텍스트 테두리 그리는 부분)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 배경

모바일·PC 모두에서 쓸 수 있는 크기 조절 수단으로, 미리보기 캔버스에 **사진 모서리 핸들**을 넣는다. 이 step은 순수 로직(기하 계산·렌더)만 만든다. 포인터 연결은 step 2에서 한다.

사진이 캔버스보다 클 때는 실제 모서리가 화면 밖에 있으므로, 핸들은 **캔버스에 보이는 사진 영역**(사진 그리기 영역 ∩ 캔버스)의 네 모서리에 둔다. 크기 조절은 **사진 중심을 기준**으로 한다(핀치와 같은 비율 방식) — 어떤 크기에서도 일관되게 동작하고, 반대 모서리 고정 방식보다 clamp와 충돌하지 않는다.

## 작업 (TDD: 테스트를 먼저 쓰고, 실패를 확인한 뒤 구현한다)

### 1. `src/lib/geometry.ts`
```ts
export type PhotoCorner = "nw" | "ne" | "sw" | "se";

// 캔버스에 보이는 사진 영역(px) = photoDrawRect ∩ 캔버스
export function visiblePhotoRect(photo: PhotoLayer, canvasW: number, canvasH: number): PxRect;

// 보이는 영역 네 모서리 좌표(px)
export function photoHandlePoints(photo: PhotoLayer, canvasW: number, canvasH: number): Record<PhotoCorner, { x: number; y: number }>;

// (px, py)가 어느 핸들 반경(radiusPx, 정사각형 판정이면 |dx|,|dy| ≤ radius) 안이면 그 모서리, 아니면 null.
// 여러 핸들이 겹치면 가장 가까운 것.
export function hitTestPhotoHandle(photo: PhotoLayer, px: number, py: number, radiusPx: number, canvasW: number, canvasH: number): PhotoCorner | null;
```

### 2. `src/lib/gestures.ts`
```ts
// 핸들 드래그로 크기 조절. 좌표는 모두 캔버스 px(기기 해상도).
// 사진 중심(photoDrawRect 중심, 시작 사진 기준) → 시작 포인터 거리 대비 현재 포인터 거리 비율로 scale을 바꾼다.
export function resizePhotoByHandle(
  startPhoto: PhotoLayer,
  startPointer: { x: number; y: number },
  currentPointer: { x: number; y: number },
  canvasW: number,
  canvasH: number,
): Pick<PhotoLayer, "scale" | "offsetX" | "offsetY">;
```
- scale은 `PHOTO_SCALE_MIN~MAX`로 clamp, offset은 `clampPhotoOffset`으로 보정. 시작 거리가 0이면 비율 1.
- 거리는 반드시 **px 단위**로 잰다. 정규화 좌표로 재면 캔버스가 세로로 길어 가로·세로 감도가 달라진다.
- 테스트: 바깥으로 끌면 커짐, 안으로 끌면 작아짐, 최소/최대에서 멈춤, 결과 offset이 clamp 범위 안.

### 3. `src/lib/render.ts`
- `options.showGuides`가 true이고, `state.photo`와 `options.photo`가 있고, `state.selectedTextId === null`일 때만 가이드 다음에 핸들을 그린다:
  - `visiblePhotoRect` 테두리: `#2997ff`, 선 두께 `Math.max(1, W * 0.004)`.
  - 네 모서리에 정사각형 핸들(한 변 `W * 0.035`): 흰색 채움 + `#2997ff` 테두리, 모서리 점이 핸들 중심.
  - `save/restore`로 감싸 다른 그리기에 상태가 새지 않게 한다.
- 내보내기(`showGuides:false`)에서는 절대 그리지 않는다. 테스트로 확인한다.
- 텍스트가 선택되면 핸들을 그리지 않는다(선택 박스와 겹치지 않게). 테스트로 확인한다.
- 렌더 함수 시그니처(`RenderOptions`)는 바꾸지 않는다.

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - ARCHITECTURE.md 디렉토리 구조를 따르는가?
   - ADR 기술 스택을 벗어나지 않았는가?
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가?
3. 결과에 따라 `phases/1-design/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (공개한 함수/타입, 핸들 표시 조건, 다음 step이 알아야 할 결정)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 핸들을 DOM 오버레이(div)로 그리지 마라. 이유: 미리보기 그림은 `renderWallpaper` 하나로만 그린다(CLAUDE.md CRITICAL). 가이드처럼 `showGuides`로 미리보기에서만 그린다.
- `PhotoLayer`에 핸들·선택 관련 필드를 추가하지 마라. 이유: 표시 여부는 `selectedTextId`와 `showGuides`로 파생된다. 저장할 상태가 아니다.
- 반대 모서리 고정(anchor) 방식으로 구현하지 마라. 이유: 화면보다 큰 사진에서 실제 모서리가 보이지 않아 동작이 어긋난다. 위의 중심 기준 비율 방식을 따른다.
- 기존 테스트를 깨뜨리지 마라
