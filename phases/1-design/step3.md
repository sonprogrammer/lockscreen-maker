# Step 3: photo-panel

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/UI_GUIDE.md` (버튼·입력 스타일, 컨트롤 라벨·도움말 타이포그래피)
- `/src/lib/reducer.ts` (step 0 — `SET_BACKGROUND`, `backgroundColor`)
- `/src/components/PhotoPanel.tsx`, `/src/components/PhotoPanel.test.tsx`
- `/src/components/TextPanel.tsx` (색 `<input type="color">`의 click 후 첫 변경만 record:true 패턴)
- `/src/components/Editor.tsx`, `/src/components/Editor.test.tsx` (PhotoPanel 연결부)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업 (TDD: 테스트를 먼저 쓰고, 실패를 확인한 뒤 구현한다)

### 1. `src/components/PhotoPanel.tsx`
```ts
interface PhotoPanelProps {
  hasPhoto: boolean;
  onPhotoFile: (file: File) => void;
  onRemovePhoto: () => void;
  onResetPhoto: () => void;           // scale 1, offset 0 (기존 그대로)
  backgroundColor: string;            // #rrggbb
  onBackgroundChange: (color: string, record: boolean) => void;
}
```
- **배경색** 컨트롤: 라벨 "배경색"(컨트롤 라벨 스타일) + `<input type="color" aria-label="배경색">`. 사진 유무와 관계없이 항상 보인다(사진이 없으면 배경색이 곧 결과물이다).
  - 색 선택기를 열고 고르는 동안 연속 `input` 이벤트가 오므로, TextPanel과 같은 규칙으로 **열기(click) 후 첫 변경만 record:true**, 이후 record:false.
- 사진이 있을 때 안내 문구를 `"캔버스에서 드래그로 이동, 모서리 핸들·두 손가락·휠로 크기 조절"`로 바꾼다.
- 버튼 이름 "위치 초기화"는 "크기·위치 초기화"로 바꾼다(이제 크기도 되돌리므로).
- 기존 `PhotoPanel.test.tsx`를 새 props·문구에 맞게 고치고, 배경색 변경 시 콜백 호출(첫 호출 record:true, 다음 false)을 테스트한다.

### 2. `src/components/Editor.tsx`
- PhotoPanel에 `backgroundColor={state.backgroundColor}`, `onBackgroundChange={(color, record) => onAction({ type: "SET_BACKGROUND", color }, record)}`를 넘긴다. 모바일 탭·PC 패널 두 곳 모두 같은 `photoPanel` 노드를 쓰는지 확인한다.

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
   - UI_GUIDE.md 금지 패턴(blur, 그라데이션, 글로우, 보라색)을 쓰지 않았는가?
3. 결과에 따라 `phases/1-design/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- PhotoPanel에 상태를 소유시키지 마라(에러 문구 같은 UI 상태 제외). 이유: 프레젠테이션 컴포넌트 규칙 — 편집 상태는 Editor의 reducer 하나.
- 크기 슬라이더나 +/- 버튼을 추가하지 마라. 이유: 사용자가 크기 조절 수단으로 캔버스 모서리 핸들을 선택했다. 요청받지 않은 기능이다.
- 색 선택 라이브러리를 추가하지 마라. 이유: 네이티브 `<input type="color">`로 충분하고 TextPanel과 일관된다.
- 기존 테스트를 깨뜨리지 마라
