# Step 5: app-icons

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md`
- `/docs/UI_GUIDE.md` (색상 — 액센트 #0066cc, 금지 패턴)
- `/docs/ARCHITECTURE.md` (app의 메타데이터 파일)
- `/src/app/layout.tsx` (step 4 — metadata)
- `/src/app/opengraph-image.tsx` (step 4 — `ImageResponse` + `dynamic = "force-static"` 사용 방식, 휴대폰 모양 디자인)
- `/src/lib/site.ts` (step 4 — `SITE_NAME`)

이전 step에서 만들어진 코드를 꼼꼼히 읽고, 설계 의도를 이해한 뒤 작업하라.

## 작업

앱 아이콘은 OG 이미지의 휴대폰 모양을 단순화한 같은 모티프로 만든다: **#0066cc 바탕의 둥근 사각형 안에 흰 세로 휴대폰 윤곽, 윤곽 위쪽에 짧은 흰 가로 막대(시계)**. 작은 크기(16px)에서도 알아보도록 선을 굵게, 요소는 2개 이하로.

### 1. `src/app/icon.svg` — 파비콘
- Next.js 메타데이터 파일 규칙으로 `<link rel="icon" type="image/svg+xml">`가 자동으로 붙는다. viewBox `0 0 32 32`, 손으로 쓴 단순한 SVG.

### 2. `src/app/apple-icon.tsx` — 홈 화면 아이콘(180×180 PNG)
- `next/og`의 `ImageResponse`, `export const dynamic = "force-static"`, `size = { width: 180, height: 180 }`, `contentType = "image/png"`.
- iOS가 모서리를 자동으로 둥글게 깎으므로 **바탕은 꽉 찬 정사각형 #0066cc**(둥근 모서리·투명 여백 없음). 같은 휴대폰 모티프.
- 글자는 넣지 않는다.

### 3. `src/app/layout.tsx`
- `metadata.appleWebApp = { title: SITE_NAME, capable: true, statusBarStyle: "default" }`를 추가한다. (홈 화면에 추가했을 때 이름)
- 아이콘 `<link>`는 메타데이터 파일 규칙이 자동으로 넣으므로 `metadata.icons`를 직접 적지 않는다.

### 4. 확인
- 빌드 후 `out/index.html`에 `rel="icon"`과 `rel="apple-touch-icon"` 링크가 있고, 가리키는 파일이 `out/` 아래 실제로 있어야 한다.
- 사람이 확인하도록 summary에 적는다: 브라우저 탭 파비콘, 아이폰 Safari "홈 화면에 추가" 아이콘 모양.

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
grep -q 'rel="icon"' out/index.html
grep -q 'rel="apple-touch-icon"' out/index.html
ls out | grep -q icon.svg
ls out | grep -q apple-icon
```

## 검증 절차

1. 위 AC 커맨드를 실행한다.
2. 아키텍처 체크리스트를 확인한다:
   - ARCHITECTURE.md 디렉토리 구조를 따르는가?
   - ADR 기술 스택을 벗어나지 않았는가?
   - CLAUDE.md CRITICAL 규칙을 위반하지 않았는가?
3. 결과에 따라 `phases/1-design/index.json`의 해당 step을 업데이트한다:
   - 성공 → `"status": "completed"`, `"summary": "산출물 한 줄 요약 + 사람이 확인할 것"`
   - 수정 3회 시도 후에도 실패 → `"status": "error"`, `"error_message": "구체적 에러 내용"`
   - 사용자 개입 필요 → `"status": "blocked"`, `"blocked_reason": "구체적 사유"` 후 즉시 중단

## 금지사항

- 아이콘 생성용 npm 패키지(sharp, png 변환기 등)를 추가하지 마라. 이유: 외부 의존성 최소화(ADR 철학). Next 내장 `ImageResponse`와 SVG로 충분하다.
- PWA manifest·서비스 워커를 추가하지 마라. 이유: 요청 범위가 아니다(아이콘만).
- 보라/인디고, 그라데이션, 글로우, 이모지를 쓰지 마라. 이유: UI_GUIDE 금지 패턴, 액센트는 #0066cc 하나.
- 외부 URL에서 리소스를 fetch 하지 마라. 이유: 빌드가 네트워크에 의존하게 된다.
- 기존 테스트를 깨뜨리지 마라
