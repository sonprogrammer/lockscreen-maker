# UI 디자인 가이드

## 디자인 원칙
1. 미리보기가 주인공이다. UI는 미리보기를 가리지 않고 주변에 물러나 있는다.
2. 한 손 모바일 편집이 기본이다. 주요 도구는 화면 하단에 두고 터치 영역은 최소 44×44px.
3. 도구처럼 보여야 한다. 마케팅 문구, 장식, 랜딩 섹션을 넣지 않는다.

## AI 슬롭 안티패턴 — 하지 마라
| 금지 사항 | 이유 |
|-----------|------|
| backdrop-filter: blur() | glass morphism은 AI 템플릿의 가장 흔한 징후 |
| gradient-text (배경 그라데이션 텍스트) | AI가 만든 SaaS 랜딩의 1번 특징 |
| "Powered by AI" 배지 | 기능이 아니라 장식. 사용자에게 가치 없음 |
| box-shadow 글로우 애니메이션 | 네온 글로우 = AI 슬롭 |
| 보라/인디고 브랜드 색상 | "AI = 보라색" 클리셰 |
| 모든 카드에 동일한 rounded-2xl | 균일한 둥근 모서리는 템플릿 느낌 |
| 배경 gradient orb (blur-3xl 원형) | 모든 AI 랜딩 페이지에 있는 장식 |

## 색상
### 배경
| 용도 | 값 |
|------|------|
| 페이지 | #0a0a0a |
| 패널 | #141414 |
| 미리보기 주변 | #000000 |

### 텍스트
| 용도 | 값 |
|------|------|
| 주 텍스트 | text-white |
| 본문 | text-neutral-300 |
| 보조 | text-neutral-400 |
| 비활성 | text-neutral-500 |

### 포인트/시맨틱 색상
| 용도 | 값 |
|------|------|
| 포인트 (선택 테두리, 주 버튼) | #f59e0b (amber-500) |
| 에러 | #ef4444 |
| 가이드 영역 오버레이 | rgba(255,255,255,0.12) + 점선 테두리 |

## 컴포넌트
### 패널
```
rounded-lg bg-[#141414] border border-neutral-800 p-4
```

### 버튼
```
Primary: rounded-lg bg-amber-500 text-black font-medium hover:bg-amber-400 min-h-11 px-4
Tool:    rounded-md text-neutral-300 hover:bg-neutral-800 min-h-11 min-w-11
Text:    text-neutral-500 hover:text-neutral-300
```

### 입력 필드
```
rounded-md bg-neutral-900 border border-neutral-800 px-3 py-2 text-white
```

## 레이아웃
- 모바일: 상단 바(기종 선택·undo/redo·내보내기) / 가운데 미리보기(세로 비율 유지, 화면에 꽉 차게) / 하단 도구 탭(사진·텍스트·스타일)
- PC(lg 이상): 가운데 미리보기 + 오른쪽 도구 패널(w-80)
- 간격: gap-2~3, 패널 내부 space-y-4

## 타이포그래피
| 용도 | 스타일 |
|------|--------|
| 앱 제목 | text-base font-semibold text-white |
| 패널 라벨 | text-xs font-medium text-neutral-400 |
| 본문 | text-sm text-neutral-300 |

UI 글꼴은 Pretendard. 편집용 글꼴 목록은 각 항목을 해당 글꼴로 미리 보여준다.

## 애니메이션
- 패널 열고 닫기: slide-up 0.2s
- 그 외 모든 애니메이션 금지

## 아이콘
- SVG 인라인, strokeWidth 1.5, 20px
- 아이콘 컨테이너(둥근 배경 박스)로 감싸지 않는다
- 아이콘만 있는 버튼에는 aria-label을 단다
