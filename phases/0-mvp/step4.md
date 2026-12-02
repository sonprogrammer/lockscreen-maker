# Step 4: fonts

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/ADR.md` (ADR-006)
- `/docs/UI_GUIDE.md` (타이포그래피: UI 글꼴 Pretendard)
- `/src/types/editor.ts` (`FontId`, step 1)
- `/src/lib/render.ts` (`RenderOptions.fontFamilies`, step 3)
- `/src/app/layout.tsx`, `/src/app/globals.css` (step 0)

## 작업

글꼴 5종: `pretendard`(Pretendard), `nanum-myeongjo`(Nanum Myeongjo), `nanum-pen`(Nanum Pen Script), `gowun-dodum`(Gowun Dodum), `black-han-sans`(Black Han Sans). 모두 OFL 라이선스.

### 1. `src/app/fonts.ts` (next/font 선언, 앱 레이어)

- Google 글꼴 4종은 `next/font/google`로 선언한다(`subsets: ['latin']`, `display: 'swap'`, `preload: false`. 한글 subset은 next/font가 지원하지 않으므로 전체 글리프가 로드된다).
- Pretendard는 npm 패키지 `pretendard`를 devDependency로 설치하고, 가변 woff2(`node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2`)를 `src/app/fonts/PretendardVariable.woff2`로 복사해 `next/font/local`로 선언한다. 복사 후 패키지는 제거해도 된다.
- 다음을 export한다:

```ts
export const FONT_FAMILIES: Record<FontId, string>; // 각 next/font 객체의 style.fontFamily (해시된 실제 family 문자열)
export const fontVariableClassNames: string;          // layout의 <html> className에 붙일 클래스들
```

### 2. `src/lib/fonts.ts` (순수/브라우저 유틸)

```ts
export interface FontOption { id: FontId; label: string } // label: 'Pretendard', '나눔명조', '나눔손글씨 펜', '고운돋움', '검은고딕'
export const FONT_OPTIONS: FontOption[];
export async function ensureFontsLoaded(families: string[], timeoutMs?: number): Promise<void>;
```

`ensureFontsLoaded`: `document.fonts.load(\`16px ${family}\`, '가A')`를 모두 기다린다. `document.fonts`가 없거나 timeoutMs(기본 3000) 초과·실패 시 에러를 던지지 않고 resolve한다(렌더가 멈추면 안 된다).

### 3. layout 연결

- `src/app/layout.tsx`의 `<html>`에 `fontVariableClassNames`를 적용하고 body 기본 글꼴을 Pretendard로 한다.

### 4. 테스트 (먼저 작성)

`src/lib/fonts.test.ts`:
- FONT_OPTIONS가 FontId 5종을 빠짐없이 한 번씩 포함
- ensureFontsLoaded: `document.fonts`가 없을 때 resolve, load가 reject해도 resolve, 타임아웃 시 resolve (가짜 타이머 사용)

## Acceptance Criteria

```bash
npm run lint
npm run build   # next/font가 빌드 시 Google 글꼴을 내려받는다 (네트워크 필요)
npm run test
```

## 금지사항

- `<link href="https://fonts.googleapis.com/...">`로 런타임에 외부 CSS를 불러오지 마라. 이유: next/font로 빌드 시 자체 호스팅해서 외부 요청을 없앤다.
- `src/lib/`에서 `next/font`를 import하지 마라. 이유: lib는 순수 로직 계층이고 테스트 환경에서 next/font가 동작하지 않는다. 매핑은 `src/app/fonts.ts`에 둔다.
- FontId 목록을 바꾸지 마라. 이유: types와 reducer 기본값이 이 id에 의존한다.
- 빌드 중 Google 글꼴 다운로드가 네트워크 문제로 실패하면 다른 우회 방법을 만들지 말고 `blocked`로 기록하라.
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
