import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorState, FontId, TextLayer } from "@/types/editor";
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
  pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? "";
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

  // 사진이 캔버스를 덮으므로 핸들은 캔버스 네 모서리. 화면 (98,198) ≈ se 모서리(반경 22 화면 px 안)
  it("핸들 드래그: SELECT_TEXT 없이 scale이 커지고 첫 변경만 기록한다", () => {
    const onAction = vi.fn();
    render(<CanvasStage state={STATE} photo={null} fontFamilies={FAMILIES} onAction={onAction} />);
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });

    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 98, clientY: 198 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 105, clientY: 210 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 110, clientY: 220 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 110, clientY: 220 });

    const calls = onAction.mock.calls;
    expect(calls.some(([a]) => a.type === "SELECT_TEXT")).toBe(false);
    expect(calls).toHaveLength(2);
    expect(calls.map(([a]) => a.type)).toEqual(["UPDATE_PHOTO", "UPDATE_PHOTO"]);
    expect(calls.map(([, record]) => record)).toEqual([true, false]);
    expect(calls[0][0].patch.scale).toBeGreaterThan(1);
    expect(calls[1][0].patch.scale).toBeGreaterThan(calls[0][0].patch.scale);
  });

  it("텍스트가 선택돼 있으면 핸들 위치를 눌러도 resize가 아니라 기존 동작을 한다", () => {
    const onAction = vi.fn();
    const state: EditorState = {
      ...STATE,
      texts: [
        {
          id: "t1",
          text: "안녕",
          fontId: "pretendard",
          fontSize: 0.05,
          color: "#ffffff",
          x: 0.5,
          y: 0.5,
          rotation: 0,
          align: "center",
          shadow: false,
          stroke: { enabled: false, color: "#000000", width: 0.08 },
        },
      ],
      selectedTextId: "t1",
    };
    render(<CanvasStage state={state} photo={null} fontFamilies={FAMILIES} onAction={onAction} />);
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });

    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 98, clientY: 198 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 110, clientY: 220 });

    expect(onAction.mock.calls[0]).toEqual([{ type: "SELECT_TEXT", id: null }, false]);
    const photoPatches = onAction.mock.calls.filter(([a]) => a.type === "UPDATE_PHOTO").map(([a]) => a.patch);
    expect(photoPatches.every((p) => !("scale" in p))).toBe(true);
  });

  it("마우스 hover: 핸들 위에서 대각선 리사이즈 커서, 벗어나면 기본값", () => {
    render(<CanvasStage state={STATE} photo={null} fontFamilies={FAMILIES} onAction={() => {}} />);
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });

    fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "mouse", clientX: 98, clientY: 198 });
    expect(canvas.style.cursor).toBe("nwse-resize");
    fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "mouse", clientX: 98, clientY: 2 });
    expect(canvas.style.cursor).toBe("nesw-resize");
    fireEvent.pointerMove(canvas, { pointerId: 1, pointerType: "mouse", clientX: 50, clientY: 100 });
    expect(canvas.style.cursor).toBe("");
  });
});

describe("CanvasStage 텍스트 직접 편집", () => {
  const TEXT: TextLayer = {
    id: "t1",
    text: "안녕",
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
  const WITH_TEXT: EditorState = { ...STATE, texts: [TEXT] };

  beforeEach(() => {
    // 히트 테스트용: measureText만 의미 있고(폭 = 글자수 * fontPx * 0.5) 나머지 그리기 메서드는 무시한다
    const ctx = new Proxy(
      { font: "10px sans-serif" } as Record<string | symbol, unknown>,
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (prop === "measureText") return (t: string) => ({ width: t.length * parseFloat(String(target.font)) * 0.5 });
          return () => {};
        },
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    // 미리보기 영역 크기(100 x 200)를 알려준다
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private cb: ResizeObserverCallback) {}
        observe() {
          this.cb([{ contentRect: { width: 100, height: 200 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        disconnect() {}
      },
    );
  });

  function tap(canvas: HTMLElement, x = 50, y = 100) {
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: x, clientY: y });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: x, clientY: y });
  }

  it("이미 선택된 텍스트를 탭하면 그 자리에 편집 입력란이 뜨고 포커스된다", () => {
    render(
      <CanvasStage state={{ ...WITH_TEXT, selectedTextId: "t1" }} photo={null} fontFamilies={FAMILIES} onAction={() => {}} />,
    );
    tap(screen.getByRole("img", { name: "잠금화면 미리보기" }));

    const input = screen.getByRole("textbox", { name: "텍스트 편집" });
    expect(input).toHaveValue("안녕");
    expect(input).toHaveFocus();
  });

  it("선택되지 않은 텍스트를 탭하면 선택만 하고 편집하지 않는다", () => {
    const onAction = vi.fn();
    render(<CanvasStage state={WITH_TEXT} photo={null} fontFamilies={FAMILIES} onAction={onAction} />);
    tap(screen.getByRole("img", { name: "잠금화면 미리보기" }));

    expect(onAction).toHaveBeenCalledWith({ type: "SELECT_TEXT", id: "t1" }, false);
    expect(screen.queryByRole("textbox", { name: "텍스트 편집" })).toBeNull();
  });

  it("선택된 텍스트를 끌면 이동만 하고 편집하지 않는다", () => {
    render(
      <CanvasStage state={{ ...WITH_TEXT, selectedTextId: "t1" }} photo={null} fontFamilies={FAMILIES} onAction={() => {}} />,
    );
    const canvas = screen.getByRole("img", { name: "잠금화면 미리보기" });
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 50, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 50, clientY: 130 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 50, clientY: 130 });

    expect(screen.queryByRole("textbox", { name: "텍스트 편집" })).toBeNull();
  });

  it("편집 중 입력은 첫 변경만 기록하고, Escape로 편집을 끝낸다", () => {
    const onAction = vi.fn();
    render(
      <CanvasStage state={{ ...WITH_TEXT, selectedTextId: "t1" }} photo={null} fontFamilies={FAMILIES} onAction={onAction} />,
    );
    tap(screen.getByRole("img", { name: "잠금화면 미리보기" }));
    onAction.mockClear();

    const input = screen.getByRole("textbox", { name: "텍스트 편집" });
    fireEvent.change(input, { target: { value: "안녕!" } });
    fireEvent.change(input, { target: { value: "안녕!!" } });
    expect(onAction.mock.calls).toEqual([
      [{ type: "UPDATE_TEXT", id: "t1", patch: { text: "안녕!" } }, true],
      [{ type: "UPDATE_TEXT", id: "t1", patch: { text: "안녕!!" } }, false],
    ]);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "텍스트 편집" })).toBeNull();
  });
});
