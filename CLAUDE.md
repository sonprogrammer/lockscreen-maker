# 프로젝트: lockscreen-maker

## 기술 스택
- Next.js 15 (App Router, `output: 'export'` 정적 사이트)
- TypeScript strict mode
- Tailwind CSS
- Vitest + Testing Library (테스트)

## 아키텍처 규칙
- CRITICAL: 사용자 사진은 절대 서버나 외부로 전송하지 말 것. 모든 이미지 처리는 브라우저에서만 한다. API 라우트를 만들지 않는다.
- CRITICAL: 미리보기와 PNG 내보내기는 반드시 같은 렌더 함수(`src/lib/render.ts`의 `renderWallpaper`)를 사용할 것. 미리보기와 결과물이 달라지면 안 된다.
- CRITICAL: 편집 상태의 좌표·크기는 기기 해상도 기준 정규화 값(0~1)으로 저장할 것. 화면 픽셀 좌표로 저장하지 않는다.
- 렌더링·상태 변환 로직은 `src/lib/`의 순수 함수로, React 컴포넌트는 `src/components/`에 둔다.
- 기종별 해상도·시계/위젯/하단 버튼 영역은 `src/lib/devices.ts` 한 곳에서만 정의한다.
- 터치·드래그는 Pointer Events로 직접 구현한다. 제스처 라이브러리를 추가하지 않는다.

## 개발 프로세스
- CRITICAL: 새 기능 구현 시 반드시 테스트를 먼저 작성하고, 테스트가 통과하는 구현을 작성할 것 (TDD)
- 커밋 메시지는 conventional commits 형식을 따를 것 (feat:, fix:, docs:, refactor:)
- 사용자에게 보이는 기능을 추가·변경하면 docs/PRD.md의 핵심 기능도 같은 커밋에서 갱신할 것

## 명령어
npm run dev      # 개발 서버
npm run build    # 프로덕션 빌드 (정적 export)
npm run lint     # ESLint
npm run test     # 테스트 (vitest run)
