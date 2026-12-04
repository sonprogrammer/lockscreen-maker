import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorState, FontId } from "@/types/editor";
import CanvasStage from "./CanvasStage";

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

// 정사각형 사진 → 세로로 긴 기기 캔버스에서 가로 이동 여유가 있다
const STATE: EditorState = {
  deviceId: "iphone-15",
  photo: { blobKey: "p", naturalWidth: 1000, naturalHeight: 1000, scale: 1, offsetX: 0, offsetY: 0 },
  texts: [],
  selectedTextId: null,
  backgroundColor: "#000000",
};

// jsdom에는 PointerEvent가 없어 fireEvent가 좌표 없는 Event를 만든다 → MouseEvent 기반으로 흉내 낸다
class FakePointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
  }
}

beforeEach(() => {
  vi.stubGlobal("PointerEvent", FakePointerEvent);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 100,
    height: 200,
    right: 100,
    bottom: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CanvasStage", () => {
  it("getContext가 null이어도 미리보기 캔버스를 렌더한다", () => {
    render(<CanvasStage state={STATE} photo={null} fontFamilies={FAMILIES} onAction={() => {}} />);
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });
    expect(canvas.tagName).toBe("CANVAS");
    expect(canvas).toHaveClass("touch-none");
  });

  it("빈 곳 드래그: 선택 해제 후 첫 사진 이동만 기록한다", () => {
    const onAction = vi.fn();
    render(<CanvasStage state={STATE} photo={null} fontFamilies={FAMILIES} onAction={onAction} />);
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });

    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 60, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 70, clientY: 100 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 70, clientY: 100 });

    expect(onAction.mock.calls).toEqual([
      [{ type: "SELECT_TEXT", id: null }, false],
      [{ type: "UPDATE_PHOTO", patch: { offsetX: expect.closeTo(0.1), offsetY: 0 } }, true],
      [{ type: "UPDATE_PHOTO", patch: { offsetX: expect.closeTo(0.2), offsetY: 0 } }, false],
    ]);
  });
});
