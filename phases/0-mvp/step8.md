# Step 8: editor-panels

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/PRD.md` (핵심 기능 1~7)
- `/docs/UI_GUIDE.md` (색, 버튼/입력/패널 클래스, 금지 패턴, 아이콘 규칙)
- `/src/types/editor.ts`, `/src/lib/devices.ts` (step 1)
- `/src/lib/reducer.ts` (step 2 — `EditorAction`)
- `/src/lib/fonts.ts`, `/src/app/fonts.ts` (step 4)
- `/src/components/CanvasStage.tsx` (step 7 — onAction(action, record) 방식)

## 작업

모두 `'use client'` 프레젠테이션 컴포넌트다. 상태를 소유하지 않고 props로 받아 콜백만 호출한다. 스타일은 UI_GUIDE.md의 클래스를 따른다. 터치 영역 최소 44px(`min-h-11`).

### 1. `src/components/TopBar.tsx`
```ts
interface TopBarProps {
  deviceId: string;
  onDeviceChange: (id: string) => void;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  onExport: () => void;
  exporting: boolean;   // true면 내보내기 버튼 비활성 + "저장 중…"
}
```
- 기종 선택은 `<select>`(DEVICES의 name 표시, `aria-label="기종"`). 되돌리기/다시하기는 아이콘 버튼(aria-label 필수), 내보내기는 Primary 버튼 "저장".

### 2. `src/components/PhotoPanel.tsx`
```ts
interface PhotoPanelProps {
  hasPhoto: boolean;
  onPhotoFile: (file: File) => void;
  onRemovePhoto: () => void;
  onResetPhoto: () => void;    // scale 1, offset 0
}
```
- `<input type="file" accept="image/*">`(숨기고 버튼 라벨로 연결). 이미지가 아닌 파일은 무시하고 에러 문구를 보여준다.
- 사진이 있으면 "위치 초기화", "사진 제거" 버튼과 "캔버스에서 드래그·두 손가락으로 조절" 안내 문구.

### 3. `src/components/TextPanel.tsx`
```ts
interface TextPanelProps {
  texts: TextLayer[];
  selectedTextId: string | null;
  fontFamilies: Record<FontId, string>;
  onAction: (action: EditorAction, record: boolean) => void;
  newId: () => string;          // ADD_TEXT에 쓸 id 생성 (부모가 주입)
}
```
- "텍스트 추가" 버튼 → `ADD_TEXT`(record:true).
- 텍스트 목록(선택 표시, 탭하면 `SELECT_TEXT` record:false).
- 선택된 텍스트 편집: 내용(textarea), 글꼴(FONT_OPTIONS — 각 항목을 해당 글꼴로 표시), 크기 슬라이더(0.01~0.3), 색(`<input type="color">`), 정렬(좌/중/우), 회전 슬라이더(-180~180), 그림자 토글, 외곽선 토글 + 색 + 두께(0~0.3), 삭제 버튼.
- 입력마다 `UPDATE_TEXT`를 보내되, textarea 타이핑과 슬라이더 드래그는 **포커스/드래그 시작 후 첫 변경만 record:true**, 이후 record:false로 보낸다(undo가 글자 단위로 쪼개지지 않게).

### 4. `src/components/ToolTabs.tsx`
- 모바일 하단 탭: "사진" / "텍스트" 두 탭으로 PhotoPanel·TextPanel 전환. `children`이 아닌 `photoPanel`, `textPanel` ReactNode props를 받는다. 탭 전환 애니메이션은 slide-up 0.2s만 허용.

### 5. 테스트 (먼저 작성)

각 컴포넌트 옆 `*.test.tsx`, Testing Library + user-event:
- TopBar: 기종 변경 시 onDeviceChange(id), canUndo=false면 되돌리기 disabled, exporting이면 저장 버튼 disabled
- PhotoPanel: 이미지 파일 업로드 → onPhotoFile, 텍스트 파일 → 호출 안 됨 + 에러 문구
- TextPanel: 추가 클릭 → ADD_TEXT(newId 결과, true), 선택 텍스트 내용 3글자 입력 → 첫 UPDATE_TEXT만 record:true, 삭제 → REMOVE_TEXT
- ToolTabs: 탭 클릭 시 해당 패널 표시

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- 컴포넌트 안에서 `editorReducer`를 호출하거나 상태를 복제해 들고 있지 마라. 이유: 상태 소유자는 step 9 Editor 하나다.
- UI_GUIDE.md의 금지 패턴(backdrop-blur, 그라데이션 텍스트, 글로우, 보라/인디고, 아이콘 둥근 배경 박스)을 쓰지 마라. 이유: 디자인 가이드.
- 아이콘 라이브러리(lucide 등)를 추가하지 마라. 이유: UI_GUIDE — SVG 인라인.
- page.tsx를 수정하지 마라. 이유: 조립은 step 9에서 한다.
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
