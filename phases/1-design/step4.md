# Step 4: open-graph

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/PRD.md` (목표, 핵심 기능 8)
- `/docs/ARCHITECTURE.md` (`src/lib/site.ts`, app의 메타데이터 파일)
- `/docs/ADR.md` (ADR-001 정적 export + Vercel)
- `/docs/UI_GUIDE.md` (색상 — 액센트 #0066cc 하나, 금지 패턴)
- `/src/app/layout.tsx` (현재 `metadata`는 title만 있음)
- `/next.config.ts` (`output: "export"`)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업 (TDD: `site.ts`는 테스트를 먼저 쓴다)

### 1. `src/lib/site.ts`
```ts
export const SITE_NAME = "Lockscreen-maker";
export const SITE_TITLE = "잠금화면 만들기";
export const SITE_DESCRIPTION = "사진에 글자를 올려 내 아이폰에 딱 맞는 잠금화면을 만들어요. 사진은 기기 밖으로 전송되지 않아요.";

// metadataBase용 사이트 URL. 우선순위:
// 1) env.NEXT_PUBLIC_SITE_URL (끝 슬래시 제거, 형식이 잘못되면 다음으로)
// 2) env.VERCEL_PROJECT_PRODUCTION_URL → `https://${값}` (Vercel이 빌드 시 넣어주는 시스템 변수, 프로토콜 없음)
// 3) "http://localhost:3000"
export function getSiteUrl(env: Record<string, string | undefined>): URL;
```
- `src/lib/site.test.ts`로 세 경우와 잘못된 URL 대체를 테스트한다. `process.env`를 직접 읽지 말고 인자로 받는다(테스트 가능성).

### 2. `src/app/layout.tsx` — `metadata`
- `metadataBase: getSiteUrl(process.env)`
- `title: SITE_TITLE`, `description`, `applicationName: SITE_NAME`
- `openGraph: { type: "website", locale: "ko_KR", siteName: SITE_NAME, title, description, url: "/" }`
- `twitter: { card: "summary_large_image", title, description }`
- `viewport`의 기존 값은 그대로 두고 `themeColor: "#f5f5f7"`만 추가한다.

### 3. `src/app/opengraph-image.tsx` — OG 이미지(1200×630 PNG)
- Next.js 메타데이터 파일 규칙(`next/og`의 `ImageResponse`)으로 만든다. `export const dynamic = "force-static"`, `export const alt`, `export const size = { width: 1200, height: 630 }`, `export const contentType = "image/png"`.
- 디자인(UI_GUIDE 준수): 배경 `#f5f5f7`, 왼쪽에 큰 제목 `Lockscreen-maker`(#1d1d1f, 굵게)와 한 줄 부제 `Make your iPhone lock screen`(#6e6e73), 오른쪽에 둥근 모서리 세로 휴대폰 모양(검은 화면 + 흰 큰 시계 `9:41` + 하단 #0066cc 작은 막대 하나). 그림자는 미리보기 캔버스처럼 휴대폰 모양에만.
- **이미지 안 글자는 라틴 문자만 쓴다.** 이유: `ImageResponse`(satori) 기본 글꼴에 한글이 없고, 프로젝트의 Pretendard는 woff2라 satori가 읽지 못한다. 한글 설명은 meta description으로 충분하다.

### 4. 확인
- 빌드 후 `out/index.html`에 `og:title`, `og:description`, `og:image`, `twitter:card` 메타 태그가 있고, `og:image`가 가리키는 파일이 `out/` 아래 실제로 존재해야 한다.

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
grep -q 'property="og:image"' out/index.html
grep -q 'property="og:title"' out/index.html
grep -q 'name="twitter:card"' out/index.html
ls out | grep -q opengraph-image
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - ARCHITECTURE.md 디렉토리 구조를 따르는가?
   - ADR 기술 스택을 벗어나지 않았는가?
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가?
3. 결과에 따라 `phases/1-design/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 + 사람이 할 것(Vercel 배포 후 카카오톡·슬랙 등에 링크를 붙여 미리보기 확인, 커스텀 도메인이면 NEXT_PUBLIC_SITE_URL 설정)"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- `output: "export"`를 끄거나 API 라우트·미들웨어를 추가하지 마라. 이유: ADR-001, CLAUDE.md — 정적 사이트다.
- 사용자 사진을 OG 이미지에 넣지 마라. 이유: 사진은 기기 밖으로 나가지 않는다(CLAUDE.md CRITICAL). OG 이미지는 빌드 시 만든 고정 이미지다.
- 외부 URL에서 글꼴이나 이미지를 fetch 하지 마라. 이유: 빌드가 네트워크에 의존하게 되고, 외부 의존성 최소화 원칙(ADR 철학)에 어긋난다.
- 배포 도메인을 코드에 하드코딩하지 마라. 이유: 도메인이 정해지지 않았다. 환경변수로 받는다.
- 보라/인디고, 그라데이션, 글로우를 쓰지 마라. 이유: UI_GUIDE 금지 패턴.
- 기존 테스트를 깨뜨리지 마라
