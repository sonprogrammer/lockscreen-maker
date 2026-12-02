# Step 0: project-setup

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/PRD.md`
- `/docs/ARCHITECTURE.md`
- `/docs/ADR.md`
- `/docs/UI_GUIDE.md`
- `/.gitignore`

## 작업

프로젝트 루트(이미 `docs/`, `scripts/`, `phases/`, `.claude/`가 있음)에 Next.js 프로젝트 뼈대를 만든다.

1. `package.json`을 직접 작성한다. 이름은 `lockscreen-maker`, `"private": true`.
   - dependencies: `next@15`, `react@19`, `react-dom@19`
   - devDependencies: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `eslint`, `eslint-config-next@15`, `@eslint/eslintrc`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`, `fake-indexeddb`
   - scripts: `"dev": "next dev"`, `"build": "next build"`, `"lint": "next lint"` (또는 Next 15에서 동작하는 `eslint .`), `"test": "vitest run"`
   - 작성 후 `npm install`을 실행해 `package-lock.json`을 만든다.
2. `tsconfig.json`: `strict: true`, 경로 별칭 `@/*` → `./src/*`.
3. `next.config.ts`: `output: 'export'`, `images: { unoptimized: true }`.
4. Tailwind v4 설정: `postcss.config.mjs`(`@tailwindcss/postcss`), `src/app/globals.css`(`@import "tailwindcss";`, body 배경 `#0a0a0a`, 텍스트 흰색).
5. ESLint 설정: `eslint.config.mjs` (next/core-web-vitals + next/typescript). `scripts/`, `phases/`, `.next/`, `out/`는 검사 대상에서 제외한다.
6. Vitest 설정: `vitest.config.ts` — environment `jsdom`, `@/` 별칭, setupFiles `vitest.setup.ts`(`@testing-library/jest-dom/vitest` import). 테스트 파일 위치는 대상 파일 옆 `*.test.ts(x)`.
7. `src/app/layout.tsx`: `<html lang="ko">`, 메타데이터 title `잠금화면 만들기`, viewport는 `width=device-width, initial-scale=1, viewport-fit=cover` 그리고 핀치 줌이 페이지 확대로 새지 않도록 `maximum-scale=1`.
8. `src/app/page.tsx`: 앱 제목만 있는 임시 페이지 (`<main>`에 `<h1>잠금화면 만들기</h1>`).
9. 스모크 테스트 `src/app/page.test.tsx`: 페이지를 렌더하고 heading이 보이는지 확인.
10. `src/components/`, `src/lib/`, `src/types/` 디렉토리는 아직 비워 둔다(필요하면 `.gitkeep`).
11. `.gitignore`에 `/out`, `.env*`, `coverage/`가 없으면 추가한다. 기존 줄은 지우지 않는다.

## Acceptance Criteria

```bash
npm run lint    # 에러 없음
npm run build   # 정적 export 성공 (out/ 생성)
npm run test    # 스모크 테스트 통과
```

## 금지사항

- `npx create-next-app`을 사용하지 마라. 이유: 루트가 비어 있지 않아 설치를 거부하거나 기존 파일(.gitignore 등)을 덮어쓸 수 있다.
- `docs/`, `scripts/`, `phases/`, `.claude/`, `CLAUDE.md`를 수정하지 마라. 이유: 하네스와 설계 문서다.
- `src/app/api/` 등 API 라우트를 만들지 마라. 이유: 정적 export이며 서버로 데이터를 보내지 않는다(CLAUDE.md CRITICAL).
- 위에 적지 않은 라이브러리(상태 관리, UI 킷, 캔버스 편집기, 제스처 라이브러리)를 추가하지 마라. 이유: ADR의 의존성 최소화.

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
