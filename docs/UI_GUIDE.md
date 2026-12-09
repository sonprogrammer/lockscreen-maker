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
액센트는 파랑 하나만 쓴다. 두 번째 브랜드 색을 추가하지 않는다.

### 배경
| 용도 | 값 |
|------|------|
| 페이지·헤더·미리보기 주변 | #f5f5f7 |
| 패널·하단 시트·입력 필드 | #ffffff |
| 세그먼트 컨트롤 트랙 | #f5f5f7 |

### 텍스트
| 용도 | 값 |
|------|------|
| 주 텍스트 | #1d1d1f |
| 보조·도움말·비활성 | #6e6e73 (흰 바탕 대비 4.5:1 이상) |
| 보조 버튼 글자 | #333333 |

### 포인트/시맨틱 색상
| 용도 | 값 |
|------|------|
| 액션 (주 버튼, 링크, 슬라이더·체크박스) | #0066cc |
| 선택 테두리, 포커스 링 | #0071e3 |
| 미리보기 캔버스 안 선택 박스·사진 크기 핸들 | #2997ff (어두운 사진 위에서 보이도록) |
| 에러 | #d70015 |
| 경계선 | #e0e0e0 (헤더 아래는 rgba(0,0,0,0.08)) |
| 가이드 영역 오버레이 | iOS 유리 요소 재현: 뒤 캔버스 blur + rgba(255,255,255,0.15) 채우기 + rgba(255,255,255,0.45) 실선 테두리. 시계·위젯은 둥근 사각형, 하단 버튼은 원 (캔버스 안 미리보기 전용, 위 backdrop-filter 금지는 UI에 적용) |

### 그림자
- 그림자는 미리보기 캔버스에만 쓴다: `shadow-[3px_5px_30px_rgba(0,0,0,0.22)]`
- 버튼, 카드, 텍스트에는 그림자를 쓰지 않는다.

## 컴포넌트
### 패널
```
PC 오른쪽 패널: bg-white border-l border-[#e0e0e0], 섹션마다 px-6 py-8 border-b
모바일 하단 시트: bg-white rounded-t-[18px] border-t border-[#e0e0e0]
```

### 버튼
```
Primary:   rounded-full bg-[#0066cc] text-white text-[17px] min-h-11 px-5
Secondary: rounded-full border border-[#0066cc] text-[#0066cc] text-sm min-h-11 px-5
Utility:   rounded-[11px] border-[3px] border-[#f0f0f0] bg-[#fafafc] text-[#333333] text-sm min-h-11 px-4
Icon:      rounded-full text-[#1d1d1f] min-h-11 min-w-11
Chip:      rounded-full bg-white border border-[#e0e0e0] / 선택 시 border-2 border-[#0071e3]
```
- 누름 상태는 모든 버튼에 `active:scale-95`.

### 탭 (모바일)
- 시트 위쪽의 세그먼트 컨트롤: 트랙 `rounded-full bg-[#f5f5f7] p-[3px]`, 선택된 탭 `bg-white border border-[#e0e0e0] font-semibold`.

### 입력 필드
```
select:   rounded-full border border-black/8 bg-white pl-4 pr-11, 기본 화살표 숨기고 인라인 SVG 화살표를 right-5에
textarea: rounded-[18px] border border-[#e0e0e0] bg-white px-4 py-3 text-[17px]
```

### 사진 크기 핸들 (미리보기 캔버스 안)
- 텍스트가 선택되지 않았고 사진이 있을 때만, 캔버스에 보이는 사진 영역의 테두리(#2997ff 1.5px 상당)와 네 모서리 흰 사각 핸들(#2997ff 테두리)을 그린다.
- 핸들 터치 영역은 화면 기준 44×44px 이상. PC에서 핸들 위에 올리면 커서를 대각선 리사이즈 모양으로 바꾼다.
- 내보내기 결과에는 그리지 않는다.

## 레이아웃
- 모바일: 상단 바(기종 선택·undo/redo·내보내기) / 가운데 미리보기(세로 비율 유지, 화면에 꽉 차게) / 하단 도구 탭(사진·텍스트·스타일)
- PC(lg 이상): 가운데 미리보기 + 오른쪽 도구 패널(w-[360px]), 헤더 왼쪽에 앱 제목
- 간격: 미리보기 주변 p-5 (PC p-12), 패널 내부 space-y-4

## 타이포그래피
| 용도 | 스타일 |
|------|--------|
| 앱 제목 "Lockscreen-maker" (PC에서만 보임) | text-[21px] font-semibold |
| 패널 제목 | text-[21px] font-semibold |
| 컨트롤 라벨 | text-sm font-semibold text-[#1d1d1f] |
| 본문 | text-[17px] |
| 도움말 | text-sm text-[#6e6e73] |

UI 글꼴은 Pretendard. 편집용 글꼴 목록은 각 항목을 해당 글꼴로 미리 보여준다.

## 애니메이션
- 패널 열고 닫기: slide-up 0.2s
- 버튼 누름: active:scale-95 (트랜지션 없이)
- 그 외 모든 애니메이션 금지

## 아이콘
- SVG 인라인, strokeWidth 1.5, 20px
- 아이콘 컨테이너(둥근 배경 박스)로 감싸지 않는다
- 아이콘만 있는 버튼에는 aria-label을 단다
