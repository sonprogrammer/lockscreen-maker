import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorState, FontId } from "@/types/editor";
import { getDevice } from "./devices";
import { deliverPng, exportFileName, renderToPngBlob, type ExportInput } from "./export";
import { createDefaultText, createInitialState } from "./reducer";

// render.test와 같은 방식: 그리기 호출을 기록하는 가짜 ctx
function fakeCtx() {
  const names: string[] = [];
  const record = (name: string) => () => {
    names.push(name);
  };
  const ctx = {
    font: "10px sans-serif",
    measureText(text: string) {
      return { width: text.length * parseFloat(ctx.font) * 0.5 };
    },
    fillRect: record("fillRect"),
    strokeRect: record("strokeRect"),
    drawImage: record("drawImage"),
    save: record("save"),
    restore: record("restore"),
    translate: record("translate"),
    rotate: record("rotate"),
    setLineDash: record("setLineDash"),
    fillText: record("fillText"),
    strokeText: record("strokeText"),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, names };
}

function fakeCanvas(blob: Blob | null = new Blob(["png"], { type: "image/png" })) {
  const { ctx, names } = fakeCtx();
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toBlob: vi.fn((cb: BlobCallback) => cb(blob)),
  };
  const create = vi.fn((w: number, h: number) => {
    canvas.width = w;
    canvas.height = h;
    return canvas as unknown as HTMLCanvasElement;
  });
  return { canvas, create, names };
}

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

function input(): ExportInput {
  const text = createDefaultText("a");
  const state: EditorState = {
    ...createInitialState("iphone-17-pro-max"),
    photo: { blobKey: "p", naturalWidth: 3000, naturalHeight: 4000, scale: 1, offsetX: 0, offsetY: 0 },
    texts: [text],
    selectedTextId: text.id, // 선택돼 있어도 내보내기에는 테두리가 없어야 한다
  };
  return { state, photo: {} as CanvasImageSource, fontFamilies: FAMILIES };
}

describe("renderToPngBlob", () => {
  afterEach(() => {
    delete (document as { fonts?: unknown }).fonts;
  });

  it("기기 해상도 크기의 캔버스에 가이드 없이 그리고 PNG Blob을 반환한다", async () => {
    const { canvas, create, names } = fakeCanvas();
    const blob = await renderToPngBlob(input(), create);

    const device = getDevice("iphone-17-pro-max");
    expect(create).toHaveBeenCalledWith(device.width, device.height);
    expect(canvas.width).toBe(device.width);
    expect(canvas.height).toBe(device.height);

    expect(names).toContain("drawImage");
    expect(names).toContain("fillText");
    expect(names).not.toContain("setLineDash");
    expect(names).not.toContain("strokeRect");
    expect(names.filter((n) => n === "fillRect")).toHaveLength(1);

    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/png");
    expect(blob.type).toBe("image/png");
  });

  it("사용 중인 글꼴만 로딩을 기다린다", async () => {
    const load = vi.fn().mockResolvedValue([]);
    Object.defineProperty(document, "fonts", { value: { load }, configurable: true });
    const base = input();
    const t = createDefaultText("b");
    const state = { ...base.state, texts: [{ ...t, fontId: "nanum-pen" as const }, { ...t, id: "c", fontId: "nanum-pen" as const }] };

    await renderToPngBlob({ ...base, state }, fakeCanvas().create);

    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith("16px Nanum Pen Script", expect.any(String));
  });

  it("toBlob이 null이면 reject한다", async () => {
    await expect(renderToPngBlob(input(), fakeCanvas(null).create)).rejects.toThrow(Error);
  });
});

describe("exportFileName", () => {
  it("lockscreen-<deviceId>.png 형식이다", () => {
    expect(exportFileName("iphone-15")).toBe("lockscreen-iphone-15.png");
  });
});

describe("deliverPng", () => {
  const blob = new Blob(["png"], { type: "image/png" });
  let click: ReturnType<typeof vi.spyOn>;
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    createObjectURL = vi.fn(() => "blob:fake");
    revokeObjectURL = vi.fn();
    // jsdom에는 createObjectURL/revokeObjectURL이 없다
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  afterEach(() => {
    click.mockRestore();
    delete (URL as { createObjectURL?: unknown }).createObjectURL;
    delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
    delete (navigator as { canShare?: unknown }).canShare;
    delete (navigator as { share?: unknown }).share;
  });

  function setShare(canShare: unknown, share: unknown) {
    Object.defineProperty(navigator, "canShare", { value: canShare, configurable: true });
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
  }

  it("canShare가 true면 파일을 share하고 'shared'를 반환한다", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(vi.fn(() => true), share);

    expect(await deliverPng(blob, "lockscreen-iphone-15.png")).toBe("shared");
    const file = share.mock.calls[0][0].files[0] as File;
    expect(file.name).toBe("lockscreen-iphone-15.png");
    expect(file.type).toBe("image/png");
    expect(click).not.toHaveBeenCalled();
  });

  it("share가 AbortError면 'cancelled'를 반환하고 다운로드하지 않는다", async () => {
    setShare(vi.fn(() => true), vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError")));

    expect(await deliverPng(blob, "a.png")).toBe("cancelled");
    expect(click).not.toHaveBeenCalled();
  });

  it("share가 AbortError 외로 실패하면 다운로드한다", async () => {
    setShare(vi.fn(() => true), vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError")));

    expect(await deliverPng(blob, "a.png")).toBe("downloaded");
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("canShare가 없으면 <a download>를 클릭하고 URL을 revoke한 뒤 'downloaded'를 반환한다", async () => {
    vi.useFakeTimers();
    expect(await deliverPng(blob, "lockscreen-iphone-15.png")).toBe("downloaded");
    const anchor = click.mock.contexts[0] as HTMLAnchorElement | undefined;
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(anchor?.download).toBe("lockscreen-iphone-15.png");
    expect(anchor?.href).toBe("blob:fake");

    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:fake");
    vi.useRealTimers();
  });
});
