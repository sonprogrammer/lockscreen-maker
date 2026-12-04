# Step 0: photo-scale-model

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/PRD.md` (핵심 기능 2 — 확대·축소, 배경색)
- `/docs/ARCHITECTURE.md` (상태 관리 — `backgroundColor`, 사진 scale 0.2~5)
- `/src/types/editor.ts` (`EditorState`, `PhotoLayer`)
- `/src/lib/reducer.ts`, `/src/lib/reducer.test.ts` (`clampPhoto`, `createInitialState`, `LOAD_STATE`)
- `/src/lib/geometry.ts`, `/src/lib/geometry.test.ts` (`photoDrawRect`, `clampPhotoOffset`)
- `/src/lib/gestures.ts`, `/src/lib/gestures.test.ts` (`pinchPhoto` — 지금 1~5로 clamp)
- `/src/lib/render.ts`, `/src/lib/render.test.ts` (지금 `#000000`으로 채움)
- `/src/lib/persist.ts` (`loadState` — 저장된 예전 상태에는 `backgroundColor`가 없다)

이전 phase(0-mvp)에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 배경

지금 사진은 cover(캔버스를 꽉 채우는 크기)보다 작게 줄일 수 없다. 이 step에서는 **사진을 화면보다 작게 줄일 수 있도록** 상태 모델을 바꾸고, 빈 영역을 칠할 **배경색**을 상태에 추가한다. UI는 건드리지 않는다(step 2, 3에서 한다).

## 작업 (TDD: 테스트를 먼저 쓰고, 실패를 확인한 뒤 구현한다)

### 1. scale 범위 상수 — `src/lib/geometry.ts`
```ts
export const PHOTO_SCALE_MIN = 0.2;
export const PHOTO_SCALE_MAX = 5;
```
- reducer의 `clampPhoto`, gestures의 `pinchPhoto`가 하드코딩된 `1`, `5` 대신 이 상수를 쓴다. 범위를 정의하는 곳은 여기 한 곳뿐이어야 한다.

### 2. `clampPhotoOffset` 규칙 변경 — `src/lib/geometry.ts`
- 축마다 독립적으로:
  - 사진이 캔버스보다 크거나 같으면(지금과 같음): 빈 공간이 생기지 않게 `±(w - W) / 2W`.
  - 사진이 캔버스보다 작으면: 사진이 캔버스 밖으로 나가지 않게 `±(W - w) / 2W`.
  - 즉 허용 범위는 `±|w - W| / 2W`. 높이도 같다.
- 기존 cover 이상 동작에 대한 테스트는 그대로 통과해야 한다. 작은 사진(예: scale 0.5) 케이스 테스트를 추가한다.

### 3. 배경색 — `src/types/editor.ts`, `src/lib/reducer.ts`
```ts
// EditorState에 추가
backgroundColor: string; // #rrggbb, 사진이 덮지 않는 영역 색. 기본 "#000000"

// EditorAction에 추가
| { type: "SET_BACKGROUND"; color: string }
```
- `createInitialState`는 `backgroundColor: "#000000"`.
- `SET_BACKGROUND`: `/^#[0-9a-f]{6}$/i`에 맞지 않는 값이거나 현재 값과 같으면 **같은 참조**를 반환한다. 맞으면 소문자로 저장한다.
- `LOAD_STATE`: 저장된 상태에 `backgroundColor`가 없거나 형식이 틀리면 `"#000000"`. (예전 버전에서 저장한 IndexedDB 상태를 깨뜨리지 않기 위함)
- `clampPhoto`는 `scale`을 `PHOTO_SCALE_MIN~PHOTO_SCALE_MAX`로 clamp. NaN 처리 규칙은 기존과 같게(최솟값) 둔다.

### 4. 제스처 — `src/lib/gestures.ts`
- `pinchPhoto`가 `PHOTO_SCALE_MIN~PHOTO_SCALE_MAX`로 clamp 한다. (CanvasStage의 휠도 `pinchPhoto`를 쓰므로 자동으로 축소가 된다.)

### 5. 렌더 — `src/lib/render.ts`
- 첫 채우기를 `#000000` 대신 `state.backgroundColor`로 한다. 미리보기·내보내기 모두 이 함수를 쓰므로 결과가 같다.

### 6. 타입 변경으로 깨지는 곳 정리
- `EditorState`에 필드가 늘어서 컴파일이 깨지는 테스트 픽스처·컴포넌트가 있으면 `backgroundColor: "#000000"`를 넣어 고친다. 동작은 바꾸지 마라.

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
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가? (좌표·크기는 정규화 값, 렌더는 `renderWallpaper` 하나)
3. 결과에 따라 `phases/1-design/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 (바꾼 파일, 공개한 상수/액션 이름, 다음 step이 알아야 할 결정)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `persist.ts`의 DB 버전이나 스토어 구조를 바꾸지 마라. 이유: 새 필드는 `LOAD_STATE`에서 기본값으로 채우면 충분하고, 마이그레이션은 기존 사용자 데이터를 날릴 위험이 있다.
- scale 범위를 reducer·gestures·CanvasStage에 각각 숫자로 다시 적지 마라. 이유: 범위가 어긋나면 제스처와 상태가 따로 논다. `geometry.ts` 상수를 import 한다.
- UI 컴포넌트(PhotoPanel, CanvasStage의 포인터 로직)를 수정하지 마라. 이유: step 2, 3의 범위다. 단, 타입 에러를 고치는 최소 수정은 허용한다.
- 기존 테스트를 깨뜨리지 마라
