# Step 5: persistence

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/ARCHITECTURE.md` (상태 관리: 사진 Blob은 IndexedDB, 상태에는 키만)
- `/docs/ADR.md` (ADR-005)
- `/src/types/editor.ts` (step 1)
- `/src/lib/reducer.ts` (step 2 — LOAD_STATE가 손상 데이터를 보정함)

## 작업

### `src/lib/persist.ts`

IndexedDB 래퍼를 라이브러리 없이 작성한다. DB 이름 `lockscreen-maker`, 버전 1, object store `state`(키 `'current'`)와 `photos`(키 = blobKey).

```ts
export async function saveState(state: EditorState): Promise<boolean>;      // 성공 여부
export async function loadState(): Promise<EditorState | null>;             // 없거나 실패 시 null
export async function savePhoto(key: string, blob: Blob): Promise<boolean>;
export async function loadPhoto(key: string): Promise<Blob | null>;
export async function deletePhotosExcept(keepKey: string | null): Promise<void>; // 안 쓰는 사진 정리
export function createDebouncedSaver(delayMs: number): { save(state: EditorState): void; flush(): Promise<void> };
```

규칙:
- **모든 함수는 에러를 던지지 않는다.** IndexedDB가 없거나(사적 브라우징, SSR) 실패하면 false/null을 반환한다. 편집은 저장 실패와 상관없이 계속돼야 한다(ADR-005).
- `loadState`는 최소한의 형태 검사(객체인지, `texts`가 배열인지, `deviceId`가 문자열인지)만 하고 통과 못 하면 null. 값 보정은 reducer의 LOAD_STATE가 한다.
- `selectedTextId`는 저장하지 않는다(null로 저장).
- debounced saver는 마지막 호출만 delayMs 뒤 저장한다.

### 테스트 (먼저 작성) `src/lib/persist.test.ts`

- `import 'fake-indexeddb/auto'`로 실제 IndexedDB 동작을 흉내 낸다(step 0에서 devDependency 설치됨). 테스트 사이 DB를 초기화한다.
- 저장→불러오기 왕복, selectedTextId가 null로 저장됨
- 사진 Blob 저장→불러오기, deletePhotosExcept 후 다른 키는 null
- 깨진 데이터(state store에 `{ foo: 1 }`)를 넣으면 loadState → null
- `indexedDB`를 undefined로 만든 환경에서 모든 함수가 throw하지 않고 false/null
- debounced saver: 가짜 타이머로 여러 번 호출 시 1번만 저장, flush 즉시 저장

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- `idb`, `idb-keyval`, `localforage` 등을 추가하지 마라. 이유: ADR-005 — 작은 래퍼로 충분하다.
- 사진을 base64 문자열로 localStorage에 저장하지 마라. 이유: 용량 제한(약 5MB)에 걸린다.
- 저장 데이터를 네트워크로 보내지 마라. 이유: CLAUDE.md CRITICAL.
- 모듈 최상위에서 `indexedDB`에 접근하지 마라. 이유: 정적 export 빌드(서버 환경)에서 import만으로 에러가 난다. 함수 호출 시점에 확인한다.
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
