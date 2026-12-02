# Step 2: editor-reducer

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/ARCHITECTURE.md` (상태 관리 절)
- `/docs/PRD.md`
- `/src/types/editor.ts`, `/src/lib/devices.ts` (step 1에서 생성)

## 작업

### 1. `src/lib/reducer.ts`

```ts
export type EditorAction =
  | { type: 'SET_DEVICE'; deviceId: string }
  | { type: 'SET_PHOTO'; photo: PhotoLayer }          // 새 사진: scale 1, offset 0으로 정규화해서 저장
  | { type: 'UPDATE_PHOTO'; patch: Partial<Pick<PhotoLayer, 'scale' | 'offsetX' | 'offsetY'>> }
  | { type: 'REMOVE_PHOTO' }
  | { type: 'ADD_TEXT'; id: string }                   // 기본값 텍스트 추가 후 선택
  | { type: 'UPDATE_TEXT'; id: string; patch: Partial<Omit<TextLayer, 'id'>> }
  | { type: 'REMOVE_TEXT'; id: string }                // 선택돼 있었으면 선택 해제
  | { type: 'SELECT_TEXT'; id: string | null }
  | { type: 'LOAD_STATE'; state: EditorState };

export function createInitialState(deviceId: string): EditorState;
export function createDefaultText(id: string): TextLayer;
export function editorReducer(state: EditorState, action: EditorAction): EditorState;
```

규칙:
- 순수 함수. 입력 state를 변경하지 않고 새 객체를 반환한다. id 생성·Date·Math.random을 reducer 안에서 쓰지 않는다(id는 액션으로 받는다).
- 값 보정(clamp): `scale` 1~5, `offsetX/offsetY` -1~1, `fontSize` 0.01~0.3, `x/y` 0~1, `rotation`은 -180~180으로 정규화, `stroke.width` 0~0.3.
- `createDefaultText`: text `"텍스트"`, fontId `pretendard`, fontSize 0.05, color `#ffffff`, x 0.5, y 0.5, rotation 0, align `center`, shadow false, stroke `{ enabled: false, color: '#000000', width: 0.08 }`.
- 존재하지 않는 id를 대상으로 한 UPDATE/REMOVE/SELECT는 state를 그대로(같은 참조) 반환한다.
- `SET_DEVICE`는 deviceId만 바꾼다. 좌표는 정규화 값이라 변환하지 않는다.
- `LOAD_STATE`는 받은 state의 deviceId가 DEVICES에 없으면 기본 기기로 바꾸고, 값 보정을 적용한다(저장된 데이터가 손상됐을 수 있음).

### 2. `src/lib/history.ts`

```ts
export interface History<T> { past: T[]; present: T; future: T[] }
export type HistoryAction<A> =
  | { type: 'APPLY'; action: A; record: boolean }   // record=false면 present만 교체(드래그 중간값, 선택 변경)
  | { type: 'UNDO' }
  | { type: 'REDO' };

export const HISTORY_LIMIT = 50;
export function createHistory<T>(present: T): History<T>;
export function withHistory<T, A>(reducer: (s: T, a: A) => T): (h: History<T>, a: HistoryAction<A>) => History<T>;
export function canUndo(h: History<unknown>): boolean;
export function canRedo(h: History<unknown>): boolean;
```

규칙:
- `record: true`: 현재 present를 past에 넣고 future를 비운다. past는 최대 HISTORY_LIMIT개(오래된 것부터 버림).
- reducer가 같은 참조를 반환하면(변화 없음) 기록하지 않는다.
- 드래그 사용 방식: 드래그 첫 이동만 `record: true`, 이후 이동은 `record: false` → 드래그 한 번이 undo 한 번.

### 3. 테스트 (먼저 작성)

`src/lib/reducer.test.ts`, `src/lib/history.test.ts`:
- 각 액션의 정상 동작과 clamp 경계값
- 입력 state 불변(`Object.freeze`한 state로 호출해도 에러 없음)
- 없는 id → 같은 참조 반환
- REMOVE_TEXT 시 선택 해제, ADD_TEXT 시 새 텍스트 선택
- history: record/undo/redo 순서, undo 후 새 record 시 future 비움, LIMIT 초과 시 past 길이 유지, record:false는 past 불변, 변화 없는 액션은 기록 안 함

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- React 훅이나 컴포넌트를 이 step에서 만들지 마라. 이유: 이 step은 순수 로직만 다룬다. 연결은 step 9에서 한다.
- `immer` 등 불변성 라이브러리를 추가하지 마라. 이유: 의존성 최소화.
- `src/types/editor.ts`의 타입을 바꾸지 마라. 필요하면 reducer.ts 안에 보조 타입을 둔다. 이유: 다른 step과의 계약.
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
