# Step 2: canvas-handles

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md` (Pointer Events 직접 구현, 제스처 라이브러리 금지)
- `/docs/UI_GUIDE.md` ("사진 크기 핸들" 절 — 터치 영역 44px, PC 커서)
- `/src/lib/geometry.ts` (step 1 — `hitTestPhotoHandle`, `PhotoCorner`)
- `/src/lib/gestures.ts` (step 1 — `resizePhotoByHandle`)
- `/src/lib/render.ts` (step 1 — 핸들 표시 조건: 미리보기 + 사진 있음 + 선택 텍스트 없음)
- `/src/components/CanvasStage.tsx`, `/src/components/CanvasStage.test.tsx` (포인터 상태 머신 `gesture.current`, `emit`의 첫 변경만 record:true 규칙, FakePointerEvent 테스트 방식)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업 (TDD: 테스트를 먼저 쓰고, 실패를 확인한 뒤 구현한다)

`src/components/CanvasStage.tsx`에 핸들 드래그를 연결한다. props는 바꾸지 않는다.

1. **새 제스처 종류** `{ kind: "resize"; startPhoto: PhotoLayer; startPointer: {x,y} /* 기기 px */ }`.
2. **포인터 다운(손가락 1개)** 판정 순서:
   1. `state.photo`가 있고 `state.selectedTextId === null`(= 핸들이 보이는 상태)이면 `hitTestPhotoHandle`로 핸들을 먼저 검사한다. 맞으면 resize 제스처를 시작하고 `SELECT_TEXT`는 보내지 않는다.
   2. 아니면 기존 로직(텍스트 히트 → 텍스트 드래그 / 사진 드래그) 그대로.
   - 좌표는 **기기 해상도 px**(`getDevice(state.deviceId)`의 width·height)로 계산한다. 기존 드래그·핀치와 같은 좌표계다.
   - 히트 반경: 화면 CSS 22px(= 44px 터치 영역의 절반)을 기기 px로 환산한다. `radiusPx = 22 * device.width / rect.width` (`rect`는 canvas `getBoundingClientRect()`).
3. **포인터 무브**: resize면 `resizePhotoByHandle` 결과로 `UPDATE_PHOTO{scale,offsetX,offsetY}`를 기존 `emit`으로 보낸다(첫 실제 변경만 record:true, 시작값과 같으면 기록 전엔 생략).
4. **두 번째 손가락**이 들어오면 기존처럼 핀치로 전환한다.
5. **PC 커서**: 버튼을 누르지 않은 `pointermove`(마우스 hover, `e.pointerType === "mouse"`)에서 핸들 위면 `nw`/`se`는 `nwse-resize`, `ne`/`sw`는 `nesw-resize`, 아니면 기본값으로 canvas `style.cursor`를 바꾼다. resize 드래그 중에도 유지한다. 리렌더를 유발하지 않게 React state가 아니라 DOM style을 직접 바꾼다.

### 테스트 (`CanvasStage.test.tsx`에 추가)
- 사진이 있고 텍스트 선택이 없을 때, 핸들 위치에서 pointerdown → 바깥쪽으로 pointermove 하면 `UPDATE_PHOTO`에 scale이 커진 값이 오고 첫 호출만 record:true.
- 텍스트가 선택된 상태에서는 같은 위치를 눌러도 resize가 아니라 기존 동작(SELECT_TEXT 등)을 한다.
- 기존 테스트의 FakePointerEvent·getBoundingClientRect spy 방식을 재사용한다.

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
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 + 사람이 확인할 것(실제 아이폰 Safari에서 핸들 잡기 쉬운지, PC 커서 모양)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 제스처 라이브러리(use-gesture, hammerjs 등)를 추가하지 마라. 이유: CLAUDE.md 규칙.
- 기하 계산(핸들 판정, scale 계산)을 컴포넌트 안에 다시 구현하지 마라. 이유: step 1의 순수 함수를 쓴다. 부족하면 lib에 추가하고 테스트를 붙인다.
- 화면 CSS px 값을 상태에 저장하지 마라. 이유: CLAUDE.md CRITICAL — 상태는 정규화 값. 반경 환산은 판정 순간에만 쓴다.
- 커서 변경을 위해 setState를 쓰지 마라. 이유: 마우스 이동마다 리렌더·캔버스 재그리기가 일어난다.
- 기존 테스트를 깨뜨리지 마라
