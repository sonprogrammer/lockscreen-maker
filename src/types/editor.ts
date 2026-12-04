// 모든 좌표·크기는 캔버스 기준 정규화 값(0~1)이다.

export interface NormRect {
  x: number; // 좌상단 기준, 0~1
  y: number;
  w: number;
  h: number;
}

export interface DeviceGuides {
  clock: NormRect; // 날짜 + 큰 시계
  widgets: NormRect; // 시계 아래 위젯 줄
  bottomButtons: NormRect[]; // 손전등·카메라 버튼 (2개)
}

export interface Device {
  id: string; // kebab-case
  name: string; // 표시용, 같은 해상도의 기종 묶음 (예: "iPhone 16 Pro / 17 / 17 Pro")
  width: number; // 물리 픽셀
  height: number;
  guides: DeviceGuides;
}

export interface PhotoLayer {
  blobKey: string; // IndexedDB 사진 Blob 키
  naturalWidth: number;
  naturalHeight: number;
  scale: number; // 1 = 캔버스를 꽉 채우는 cover 크기, PHOTO_SCALE_MIN~PHOTO_SCALE_MAX (geometry.ts)
  offsetX: number; // cover 위치 기준 중심 이동량, 캔버스 너비 대비 비율
  offsetY: number; // 캔버스 높이 대비 비율
}

export type FontId = "pretendard" | "nanum-myeongjo" | "nanum-pen" | "gowun-dodum" | "black-han-sans";

export interface TextLayer {
  id: string;
  text: string; // 줄바꿈(\n) 허용
  fontId: FontId;
  fontSize: number; // 캔버스 높이 대비 비율 (예: 0.04)
  color: string; // #rrggbb
  x: number; // 텍스트 박스 중심, 0~1
  y: number;
  rotation: number; // 도(degree), -180~180
  align: "left" | "center" | "right";
  shadow: boolean;
  stroke: { enabled: boolean; color: string; width: number }; // width: fontSize 대비 비율 (예: 0.08)
}

export interface EditorState {
  deviceId: string;
  photo: PhotoLayer | null;
  texts: TextLayer[];
  selectedTextId: string | null;
  backgroundColor: string; // #rrggbb, 사진이 덮지 않는 영역 색. 기본 "#000000"
}
