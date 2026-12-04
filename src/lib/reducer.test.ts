import { describe, expect, it } from "vitest";
import type { EditorState, PhotoLayer, TextLayer } from "@/types/editor";
import { DEFAULT_DEVICE_ID } from "./devices";
import { PHOTO_SCALE_MAX, PHOTO_SCALE_MIN } from "./geometry";
import { createDefaultText, createInitialState, editorReducer } from "./reducer";

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === "object") {
    for (const v of Object.values(obj)) deepFreeze(v);
    Object.freeze(obj);
  }
  return obj;
}

const photo: PhotoLayer = {
  blobKey: "photo-1",
  naturalWidth: 3000,
  naturalHeight: 4000,
  scale: 2,
  offsetX: 0.3,
  offsetY: -0.2,
};

function stateWithText(): EditorState {
  return deepFreeze({
    ...createInitialState("iphone-15"),
    photo: { ...photo, scale: 1, offsetX: 0, offsetY: 0 },
    texts: [createDefaultText("a"), createDefaultText("b")],
    selectedTextId: "a",
  });
}

function textOf(state: EditorState, id: string): TextLayer {
  return state.texts.find((t) => t.id === id)!;
}

describe("createInitialState / createDefaultText", () => {
  it("초기 상태는 사진·텍스트·선택이 비어 있다", () => {
    expect(createInitialState("iphone-17")).toEqual({
      deviceId: "iphone-17",
      photo: null,
      texts: [],
      selectedTextId: null,
      backgroundColor: "#000000",
    });
  });

  it("기본 텍스트 값", () => {
    expect(createDefaultText("t1")).toEqual({
      id: "t1",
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
    });
  });
});

describe("SET_DEVICE", () => {
  it("deviceId만 바꾸고 좌표는 그대로 둔다", () => {
    const s = stateWithText();
    const next = editorReducer(s, { type: "SET_DEVICE", deviceId: "iphone-17-pro-max" });
    expect(next.deviceId).toBe("iphone-17-pro-max");
    expect(next.texts).toBe(s.texts);
    expect(next.photo).toBe(s.photo);
  });

  it("같은 기기면 같은 참조를 반환한다", () => {
    const s = stateWithText();
    expect(editorReducer(s, { type: "SET_DEVICE", deviceId: "iphone-15" })).toBe(s);
  });
});

describe("사진 액션", () => {
  it("SET_PHOTO는 scale 1, offset 0으로 저장한다", () => {
    const s = deepFreeze(createInitialState(DEFAULT_DEVICE_ID));
    const next = editorReducer(s, { type: "SET_PHOTO", photo });
    expect(next.photo).toEqual({ ...photo, scale: 1, offsetX: 0, offsetY: 0 });
  });

  it("UPDATE_PHOTO는 patch를 적용하고 clamp한다", () => {
    const s = stateWithText();
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 2.5, offsetX: 0.4 } }).photo).toMatchObject({
      scale: 2.5,
      offsetX: 0.4,
      offsetY: 0,
    });
    expect(
      editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 9, offsetX: -3, offsetY: 3 } }).photo,
    ).toMatchObject({ scale: 5, offsetX: -1, offsetY: 1 });
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 0.5 } }).photo?.scale).toBe(0.5);
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 0.05 } }).photo?.scale).toBe(PHOTO_SCALE_MIN);
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 99 } }).photo?.scale).toBe(PHOTO_SCALE_MAX);
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: NaN } }).photo?.scale).toBe(PHOTO_SCALE_MIN);
  });

  it("사진이 없으면 UPDATE_PHOTO·REMOVE_PHOTO는 같은 참조", () => {
    const s = deepFreeze(createInitialState(DEFAULT_DEVICE_ID));
    expect(editorReducer(s, { type: "UPDATE_PHOTO", patch: { scale: 2 } })).toBe(s);
    expect(editorReducer(s, { type: "REMOVE_PHOTO" })).toBe(s);
  });

  it("REMOVE_PHOTO는 사진을 지운다", () => {
    expect(editorReducer(stateWithText(), { type: "REMOVE_PHOTO" }).photo).toBeNull();
  });
});

describe("SET_BACKGROUND", () => {
  it("#rrggbb 색을 소문자로 저장한다", () => {
    const s = stateWithText();
    expect(editorReducer(s, { type: "SET_BACKGROUND", color: "#FF8800" }).backgroundColor).toBe("#ff8800");
  });

  it("형식이 틀리거나 같은 색이면 같은 참조", () => {
    const s = stateWithText();
    for (const color of ["red", "#fff", "#12345g", "ff8800", "#ff88001", ""]) {
      expect(editorReducer(s, { type: "SET_BACKGROUND", color })).toBe(s);
    }
    expect(editorReducer(s, { type: "SET_BACKGROUND", color: "#000000" })).toBe(s);
  });
});

describe("텍스트 액션", () => {
  it("ADD_TEXT는 기본 텍스트를 추가하고 선택한다", () => {
    const s = stateWithText();
    const next = editorReducer(s, { type: "ADD_TEXT", id: "c" });
    expect(next.texts.map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(textOf(next, "c")).toEqual(createDefaultText("c"));
    expect(next.selectedTextId).toBe("c");
  });

  it("UPDATE_TEXT는 해당 텍스트만 바꾼다", () => {
    const s = stateWithText();
    const next = editorReducer(s, { type: "UPDATE_TEXT", id: "b", patch: { text: "안녕", x: 0.2, color: "#ff0000" } });
    expect(textOf(next, "b")).toMatchObject({ text: "안녕", x: 0.2, color: "#ff0000" });
    expect(textOf(next, "a")).toBe(textOf(s, "a"));
  });

  it("UPDATE_TEXT clamp 경계값", () => {
    const s = stateWithText();
    const upd = (patch: Partial<Omit<TextLayer, "id">>) =>
      textOf(editorReducer(s, { type: "UPDATE_TEXT", id: "a", patch }), "a");

    expect(upd({ fontSize: 0 }).fontSize).toBe(0.01);
    expect(upd({ fontSize: 1 }).fontSize).toBe(0.3);
    expect(upd({ fontSize: 0.3 }).fontSize).toBe(0.3);
    expect(upd({ x: -0.5, y: 1.5 })).toMatchObject({ x: 0, y: 1 });
    expect(upd({ x: 1, y: 0 })).toMatchObject({ x: 1, y: 0 });
    expect(upd({ stroke: { enabled: true, color: "#000000", width: 0.5 } }).stroke.width).toBe(0.3);
    expect(upd({ stroke: { enabled: true, color: "#000000", width: -1 } }).stroke.width).toBe(0);
  });

  it("rotation은 -180~180으로 정규화한다", () => {
    const s = stateWithText();
    const rot = (rotation: number) =>
      textOf(editorReducer(s, { type: "UPDATE_TEXT", id: "a", patch: { rotation } }), "a").rotation;

    expect(rot(45)).toBe(45);
    expect(rot(-90)).toBe(-90);
    expect(rot(180)).toBe(180);
    expect(rot(190)).toBe(-170);
    expect(rot(-190)).toBe(170);
    expect(rot(720 + 30)).toBe(30);
  });

  it("REMOVE_TEXT는 선택돼 있으면 선택을 해제한다", () => {
    const s = stateWithText();
    const removedSelected = editorReducer(s, { type: "REMOVE_TEXT", id: "a" });
    expect(removedSelected.texts.map((t) => t.id)).toEqual(["b"]);
    expect(removedSelected.selectedTextId).toBeNull();

    const removedOther = editorReducer(s, { type: "REMOVE_TEXT", id: "b" });
    expect(removedOther.selectedTextId).toBe("a");
  });

  it("SELECT_TEXT는 선택을 바꾸고 null로 해제할 수 있다", () => {
    const s = stateWithText();
    expect(editorReducer(s, { type: "SELECT_TEXT", id: "b" }).selectedTextId).toBe("b");
    expect(editorReducer(s, { type: "SELECT_TEXT", id: null }).selectedTextId).toBeNull();
  });

  it("없는 id는 같은 참조를 반환한다", () => {
    const s = stateWithText();
    expect(editorReducer(s, { type: "UPDATE_TEXT", id: "zzz", patch: { x: 0.1 } })).toBe(s);
    expect(editorReducer(s, { type: "REMOVE_TEXT", id: "zzz" })).toBe(s);
    expect(editorReducer(s, { type: "SELECT_TEXT", id: "zzz" })).toBe(s);
  });
});

describe("LOAD_STATE", () => {
  it("없는 deviceId는 기본 기기로 바꾸고 값을 보정한다", () => {
    const loaded: EditorState = deepFreeze({
      deviceId: "android-phone",
      photo: { ...photo, scale: 10, offsetX: 2, offsetY: -2 },
      texts: [{ ...createDefaultText("x"), fontSize: 5, x: -1, y: 2, rotation: 270, stroke: { enabled: true, color: "#000000", width: 9 } }],
      selectedTextId: "x",
      backgroundColor: "#AABBCC",
    });
    const next = editorReducer(stateWithText(), { type: "LOAD_STATE", state: loaded });
    expect(next.deviceId).toBe(DEFAULT_DEVICE_ID);
    expect(next.photo).toMatchObject({ scale: 5, offsetX: 1, offsetY: -1 });
    expect(next.texts[0]).toMatchObject({ fontSize: 0.3, x: 0, y: 1, rotation: -90 });
    expect(next.texts[0].stroke.width).toBe(0.3);
    expect(next.selectedTextId).toBe("x");
    expect(next.backgroundColor).toBe("#aabbcc");
  });

  it("backgroundColor가 없거나(예전 저장 상태) 형식이 틀리면 #000000", () => {
    // 예전 버전 저장 상태: backgroundColor 필드가 없다
    const legacy: Partial<EditorState> = { ...stateWithText() };
    delete legacy.backgroundColor;
    const missing = editorReducer(stateWithText(), {
      type: "LOAD_STATE",
      state: deepFreeze(legacy) as unknown as EditorState,
    });
    expect(missing.backgroundColor).toBe("#000000");
    const bad = editorReducer(stateWithText(), {
      type: "LOAD_STATE",
      state: deepFreeze({ ...stateWithText(), backgroundColor: "red" }),
    });
    expect(bad.backgroundColor).toBe("#000000");
  });

  it("정상 state는 그대로 불러온다", () => {
    const loaded = stateWithText();
    const next = editorReducer(deepFreeze(createInitialState("iphone-air")), { type: "LOAD_STATE", state: loaded });
    expect(next).toEqual(loaded);
  });

  it("없는 텍스트를 가리키는 selectedTextId는 null로 바꾼다", () => {
    const loaded = deepFreeze({ ...createInitialState(DEFAULT_DEVICE_ID), selectedTextId: "ghost" });
    expect(editorReducer(stateWithText(), { type: "LOAD_STATE", state: loaded }).selectedTextId).toBeNull();
  });
});
