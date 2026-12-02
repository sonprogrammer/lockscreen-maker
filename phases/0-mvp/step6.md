# Step 6: export

## 읽어야 할 파일

먼저 아래 파일들을 읽고 프로젝트의 아키텍처와 설계 의도를 파악하라:

- `/CLAUDE.md` (CRITICAL: 같은 렌더 함수 사용)
- `/docs/ARCHITECTURE.md` (데이터 흐름의 내보내기 부분)
- `/docs/PRD.md` (핵심 기능 7: 내보내기)
- `/src/lib/render.ts`, `/src/lib/geometry.ts` (step 3)
- `/src/lib/devices.ts` (step 1), `/src/lib/fonts.ts` (step 4)

## 작업

### `src/lib/export.ts`

```ts
export interface ExportInput {
  state: EditorState;
  photo: CanvasImageSource | null;
  fontFamilies: Record<FontId, string>;
}

// 테스트에서 캔버스를 주입할 수 있도록 createCanvas를 선택 인자로 받는다 (기본: document.createElement('canvas'))
export async function renderToPngBlob(input: ExportInput, createCanvas?: (w: number, h: number) => HTMLCanvasElement): Promise<Blob>;

export function exportFileName(deviceId: string): string; // `lockscreen-${deviceId}.png`

// 아이폰: Web Share API로 파일 공유(사진 앱 저장 가능). 미지원·취소 외 실패 시 <a download>로 내려받기
export async function deliverPng(blob: Blob, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'>;
```

규칙:
- `renderToPngBlob`: 캔버스 크기는 `getDevice(state.deviceId)`의 width×height. 그리기 전에 `ensureFontsLoaded`로 사용 중인 글꼴만 로딩을 기다린다. 반드시 `renderWallpaper(ctx, state, { ..., showGuides: false })`로 그린다. `toBlob('image/png')`가 null이면 Error를 던진다.
- `deliverPng`: `navigator.canShare?.({ files: [file] })`가 true면 `navigator.share({ files: [file] })`. 사용자가 공유를 취소하면(`AbortError`) `'cancelled'`를 반환하고 다운로드로 넘어가지 않는다. 그 외에는 object URL + `<a download>` 클릭 후 URL을 revoke한다.

### 테스트 (먼저 작성) `src/lib/export.test.ts`

- 가짜 캔버스(getContext가 가짜 ctx 반환, toBlob이 Blob 반환)를 주입해서: 캔버스 크기가 기기 해상도와 같음, 가이드가 그려지지 않음(render.test와 같은 기준)
- toBlob이 null → reject
- exportFileName 형식
- deliverPng: canShare true → share 호출 & 'shared'; share가 AbortError → 'cancelled'이고 다운로드 안 함; canShare 없음 → a.click 호출 & 'downloaded'

## Acceptance Criteria

```bash
npm run lint
npm run build
npm run test
```

## 금지사항

- 내보내기용으로 렌더 로직을 복사하거나 따로 그리지 마라. 이유: CLAUDE.md CRITICAL.
- 미리보기 캔버스를 그대로 toBlob하지 마라. 이유: 미리보기는 화면 크기이고 가이드가 그려져 있다. 기기 해상도 오프스크린 캔버스에 새로 그린다.
- 이미지를 서버로 보내 변환하지 마라. 이유: CLAUDE.md CRITICAL.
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
