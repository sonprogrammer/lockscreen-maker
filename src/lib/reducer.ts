import type { EditorState, PhotoLayer, TextLayer } from "@/types/editor";
import { DEFAULT_DEVICE_ID, DEVICES } from "./devices";
import { PHOTO_SCALE_MAX, PHOTO_SCALE_MIN } from "./geometry";

export type EditorAction =
  | { type: "SET_DEVICE"; deviceId: string }
  | { type: "SET_PHOTO"; photo: PhotoLayer } // 새 사진: scale 1, offset 0으로 정규화해서 저장
  | { type: "UPDATE_PHOTO"; patch: Partial<Pick<PhotoLayer, "scale" | "offsetX" | "offsetY">> }
  | { type: "REMOVE_PHOTO" }
  | { type: "ADD_TEXT"; id: string } // 기본값 텍스트 추가 후 선택
  | { type: "UPDATE_TEXT"; id: string; patch: Partial<Omit<TextLayer, "id">> }
  | { type: "REMOVE_TEXT"; id: string } // 선택돼 있었으면 선택 해제
  | { type: "SELECT_TEXT"; id: string | null }
  | { type: "SET_BACKGROUND"; color: string } // #rrggbb만 허용, 소문자로 저장
  | { type: "LOAD_STATE"; state: EditorState };

const DEFAULT_BACKGROUND = "#000000";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function isHexColor(v: unknown): v is string {
  return typeof v === "string" && HEX_COLOR.test(v);
}

export function createInitialState(deviceId: string): EditorState {
  return { deviceId, photo: null, texts: [], selectedTextId: null, backgroundColor: DEFAULT_BACKGROUND };
}

export function createDefaultText(id: string): TextLayer {
  return {
    id,
    text: "텍스트",
    fontId: "pretendard",
    fontSize: 0.05,
    color: "#ffffff",
    x: 0.5,
    y: 0.5,
    rotation: 0,
    align: "center",
    shadow: false,
    stroke: { enabled: false, color: "#000000", width: 0.08 },
  };
}

// NaN 등 비정상 값(손상된 저장 데이터)은 min으로 보정한다.
function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
}

// (-180, 180] 범위로 정규화
function normalizeRotation(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const r = ((deg % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
}

function clampPhoto(p: PhotoLayer): PhotoLayer {
  return { ...p, scale: clamp(p.scale, PHOTO_SCALE_MIN, PHOTO_SCALE_MAX), offsetX: clamp(p.offsetX, -1, 1), offsetY: clamp(p.offsetY, -1, 1) };
}

function clampText(t: TextLayer): TextLayer {
  return {
    ...t,
    fontSize: clamp(t.fontSize, 0.01, 0.3),
    x: clamp(t.x, 0, 1),
    y: clamp(t.y, 0, 1),
    rotation: normalizeRotation(t.rotation),
    stroke: { ...t.stroke, width: clamp(t.stroke.width, 0, 0.3) },
  };
}

function hasText(state: EditorState, id: string): boolean {
  return state.texts.some((t) => t.id === id);
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "SET_DEVICE":
      if (action.deviceId === state.deviceId) return state;
      return { ...state, deviceId: action.deviceId };

    case "SET_PHOTO":
      return { ...state, photo: { ...action.photo, scale: 1, offsetX: 0, offsetY: 0 } };

    case "UPDATE_PHOTO":
      if (!state.photo) return state;
      return { ...state, photo: clampPhoto({ ...state.photo, ...action.patch }) };

    case "REMOVE_PHOTO":
      if (!state.photo) return state;
      return { ...state, photo: null };

    case "ADD_TEXT":
      return { ...state, texts: [...state.texts, createDefaultText(action.id)], selectedTextId: action.id };

    case "UPDATE_TEXT":
      if (!hasText(state, action.id)) return state;
      return {
        ...state,
        texts: state.texts.map((t) => (t.id === action.id ? clampText({ ...t, ...action.patch }) : t)),
      };

    case "REMOVE_TEXT":
      if (!hasText(state, action.id)) return state;
      return {
        ...state,
        texts: state.texts.filter((t) => t.id !== action.id),
        selectedTextId: state.selectedTextId === action.id ? null : state.selectedTextId,
      };

    case "SELECT_TEXT":
      if (action.id === state.selectedTextId) return state;
      if (action.id !== null && !hasText(state, action.id)) return state;
      return { ...state, selectedTextId: action.id };

    case "SET_BACKGROUND": {
      if (!isHexColor(action.color)) return state;
      const color = action.color.toLowerCase();
      if (color === state.backgroundColor) return state;
      return { ...state, backgroundColor: color };
    }

    case "LOAD_STATE": {
      const s = action.state;
      const texts = s.texts.map(clampText);
      return {
        deviceId: DEVICES.some((d) => d.id === s.deviceId) ? s.deviceId : DEFAULT_DEVICE_ID,
        photo: s.photo ? clampPhoto(s.photo) : null,
        texts,
        selectedTextId: texts.some((t) => t.id === s.selectedTextId) ? s.selectedTextId : null,
        // 예전 버전에서 저장한 상태에는 backgroundColor가 없다
        backgroundColor: isHexColor(s.backgroundColor) ? s.backgroundColor.toLowerCase() : DEFAULT_BACKGROUND,
      };
    }
  }
}
