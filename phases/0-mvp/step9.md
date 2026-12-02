# Step 9: editor-integration

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/PRD.md`, `/docs/ARCHITECTURE.md`, `/docs/ADR.md`, `/docs/UI_GUIDE.md` (레이아웃 절)
- `/src/types/editor.ts`, `/src/lib/devices.ts` (step 1)
- `/src/lib/reducer.ts`, `/src/lib/history.ts` (step 2)
- `/src/lib/render.ts`, `/src/lib/geometry.ts` (step 3)
- `/src/lib/fonts.ts`, `/src/app/fonts.ts` (step 4)
- `/src/lib/persist.ts` (step 5), `/src/lib/export.ts` (step 6)
- `/src/components/CanvasStage.tsx` (step 7)
- `/src/components/TopBar.tsx`, `PhotoPanel.tsx`, `TextPanel.tsx`, `ToolTabs.tsx` (step 8)

## 작업

### 1. `src/components/Editor.tsx` (`'use client'`) — 상태의 유일한 소유자

- `useReducer(withHistory(editorReducer), ...)`. `onAction(action, record)` → `dispatch({ type: 'APPLY', action, record })`. `SELECT_TEXT`는 항상 record:false로 보낸다.
- **초기화 (마운트 시 1회)**:
  1. `loadState()` 결과가 있으면 `LOAD_STATE`(record:false). 사진 키가 있으면 `loadPhoto` → 디코딩. 사진 Blob이 없으면 `REMOVE_PHOTO`(record:false).
  2. 저장된 상태가 없으면 `nearestDevice(screen.width, screen.height, devicePixelRatio)`로 기종을 정해 초기 상태.
  3. 초기화가 끝나기 전에는 자동 저장하지 않는다(빈 상태로 덮어쓰기 방지). 초기화 후 history의 past는 비어 있어야 한다.
- **사진 업로드**: `crypto.randomUUID()`로 키 생성 → `savePhoto(key, file)` → `createImageBitmap(file)`(실패 시 `<img>` + object URL로 디코딩) → `SET_PHOTO`(record:true) → `deletePhotosExcept(key)`. 디코딩 실패 시 에러 문구 표시, 상태 변경 없음.
- **사진 디코딩 결과**(`CanvasImageSource`)는 state가 아닌 별도 React state/ref에 둔다.
- **자동 저장**: `createDebouncedSaver(500)`로 present가 바뀔 때마다 저장, `pagehide`/`visibilitychange(hidden)` 때 `flush()`.
- **글꼴**: 사용 중인 fontId의 family로 `ensureFontsLoaded` 후 `redrawKey`를 증가시켜 다시 그리게 한다.
- **내보내기**: `renderToPngBlob` → `deliverPng(blob, exportFileName(deviceId))`. 진행 중 `exporting` true. 실패 시 에러 문구.
- **키보드(PC)**: Cmd/Ctrl+Z 되돌리기, Shift+Cmd/Ctrl+Z 다시하기, 선택된 텍스트가 있고 입력 요소에 포커스가 없을 때 Delete/Backspace → REMOVE_TEXT.
- **레이아웃** (UI_GUIDE.md):
  - 모바일: 상단 TopBar / 가운데 CanvasStage(남는 높이 전부, 배경 #000) / 하단 ToolTabs. `h-dvh`, safe-area 여백(`env(safe-area-inset-*)`).
  - `lg` 이상: 가운데 CanvasStage + 오른쪽 `w-80` 패널(PhotoPanel, TextPanel 세로 배치), ToolTabs 숨김.

### 2. `src/app/page.tsx`

- Editor만 렌더한다. step 0의 임시 heading은 제거하되, 접근성을 위해 TopBar 또는 Editor 안에 `<h1 className="sr-only">잠금화면 만들기</h1>`을 둔다(step 0 스모크 테스트가 통과하도록 유지하거나, 테스트를 새 구조에 맞게 수정).

### 3. 테스트 (먼저 작성) `src/components/Editor.test.tsx`

- `fake-indexeddb/auto` 사용. 캔버스 getContext는 null(jsdom 기본)이어도 동작.
- 렌더 후 "텍스트 추가" 클릭 → 텍스트 목록에 항목 생김 → 되돌리기 클릭 → 사라짐 → 다시하기 → 다시 생김
- 텍스트 추가 후 debounced 저장이 일어나 `loadState()`에 텍스트 1개가 들어 있음 (가짜 타이머 또는 waitFor)
- 저장된 상태(`saveState`로 미리 넣음)가 있으면 마운트 후 그 텍스트가 보이고, 되돌리기 버튼은 disabled
- 기종 select 변경 → select 값이 바뀜

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- 사진이나 상태를 fetch/XHR/sendBeacon 등으로 외부에 보내지 마라. 이유: CLAUDE.md CRITICAL.
- 렌더·제스처·저장 로직을 Editor 안에 다시 구현하지 마라. 이유: lib와 step 7/8 컴포넌트를 재사용한다. 부족한 부분은 해당 lib 함수에 최소한으로 추가하고 테스트를 붙인다.
- 렌더 중(컴포넌트 본문)에서 `window`, `screen`, `indexedDB`에 접근하지 마라. 이유: 정적 export 프리렌더 시 에러. useEffect 안에서만 접근한다.
- 전역 상태 라이브러리(zustand, redux 등)를 추가하지 마라. 이유: ARCHITECTURE — useReducer 하나.
- 기존 테스트를 깨뜨리지 마라.

## 완료 후 사람이 확인할 것 (summary에 함께 적어라)

자동 테스트로 확인할 수 없는 항목: 실제 아이폰 Safari에서 핀치 줌/드래그 감, 공유 시트로 사진 앱 저장, 기종별 시계·위젯·하단 버튼 가이드 위치가 실제 잠금화면과 맞는지.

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
