# 아키텍처

## 디렉토리 구조
```
src/
├── app/               # 페이지 (page.tsx는 편집기 하나), 메타데이터 파일(opengraph-image, icon.svg, apple-icon). API 라우트 없음
├── components/        # UI 컴포넌트 (Editor, CanvasStage, TextPanel, PhotoPanel, DevicePicker, ExportButton 등)
├── types/             # TypeScript 타입 정의 (EditorState, TextLayer, PhotoLayer, Device)
└── lib/               # 순수 로직
    ├── devices.ts     # 기종 목록: 해상도, 시계/위젯/하단 버튼 영역(정규화 좌표)
    ├── fonts.ts       # 제공 글꼴 목록 + 캔버스용 로딩(document.fonts.load)
    ├── render.ts      # renderWallpaper(ctx, state, size, options) — 미리보기·내보내기 공용
    ├── reducer.ts     # 편집 상태 reducer (액션 → 새 상태)
    ├── history.ts     # undo/redo 스택
    ├── persist.ts     # IndexedDB 자동 저장/복원
    ├── export.ts      # PNG Blob 생성 + 다운로드/공유 시트
    └── site.ts        # 사이트 URL(metadataBase) 계산
```
`services/`(외부 API 래퍼)는 사용하지 않는다. 외부 API를 호출하지 않기 때문이다.

## 패턴
- 페이지는 정적 export. 편집기는 전부 Client Component (`'use client'`).
- 로직은 `lib/`의 순수 함수로 두고 단위 테스트한다. 컴포넌트는 상태를 읽고 액션을 dispatch만 한다.
- 렌더링은 단일 함수 `renderWallpaper`가 담당한다. 미리보기는 화면 크기 캔버스에, 내보내기는 기종 해상도의 오프스크린 캔버스에 같은 함수로 그린다. `options.showGuides`로 가이드 표시 여부만 다르다.

## 데이터 흐름
```
사용자 입력 (Pointer/폼)
  → 컴포넌트가 액션 dispatch
  → reducer가 새 EditorState 생성 (history에 기록)
  → renderWallpaper가 미리보기 캔버스에 다시 그림
  → persist가 디바운스 후 IndexedDB에 저장

내보내기: EditorState → 기종 해상도 오프스크린 캔버스에 renderWallpaper(showGuides: false)
  → toBlob(PNG) → Web Share API(파일 공유 지원 시) 또는 <a download>
```

## 상태 관리
- `useReducer` 하나로 EditorState 관리. 전역 상태 라이브러리는 쓰지 않는다.
- EditorState: `{ deviceId, backgroundColor, photo: { blobKey, scale, offsetX, offsetY } | null, texts: TextLayer[], selectedTextId }`
- 사진 scale은 0.2~5 (1 = cover). 1보다 작으면 사진이 캔버스 안에 머물도록, 크면 빈 공간이 없도록 offset을 보정한다.
- 좌표·크기는 기기 해상도 기준 정규화 값(0~1). 글자 크기도 캔버스 높이 대비 비율로 저장한다.
- 사진 원본은 Blob으로 IndexedDB에 저장하고 상태에는 키만 둔다.
- undo/redo는 드래그 중간값이 아닌 동작 단위(드래그 시작~끝)로 기록한다.
