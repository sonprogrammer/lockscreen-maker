// jsdom의 Blob은 structuredClone이 안 되므로 Node 환경에서 실행한다.
// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EditorState } from "@/types/editor";
import { createDefaultText } from "./reducer";
import {
  createDebouncedSaver,
  deletePhotosExcept,
  loadPhoto,
  loadState,
  savePhoto,
  saveState,
} from "./persist";

function sampleState(text = "안녕"): EditorState {
  return {
    deviceId: "iphone-15",
    photo: { blobKey: "p1", naturalWidth: 100, naturalHeight: 200, scale: 1.5, offsetX: 0.1, offsetY: -0.1 },
    texts: [{ ...createDefaultText("t1"), text }],
    selectedTextId: "t1",
    backgroundColor: "#000000",
  };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("state", () => {
  it("저장 후 불러오면 같은 상태이고 selectedTextId는 null", async () => {
    expect(await saveState(sampleState())).toBe(true);
    expect(await loadState()).toEqual({ ...sampleState(), selectedTextId: null });
  });

  it("저장된 것이 없으면 null", async () => {
    expect(await loadState()).toBeNull();
  });

  it("깨진 데이터는 null", async () => {
    await saveState(sampleState()); // DB·store 생성
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("lockscreen-maker", 1);
      req.onsuccess = () => resolve(req.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put({ foo: 1 }, "current");
      tx.oncomplete = () => resolve();
    });
    db.close();
    expect(await loadState()).toBeNull();
  });
});

describe("photos", () => {
  it("Blob 저장→불러오기", async () => {
    expect(await savePhoto("a", new Blob(["hello"], { type: "image/png" }))).toBe(true);
    const blob = await loadPhoto("a");
    expect(blob).not.toBeNull();
    expect(await blob!.text()).toBe("hello");
    expect(blob!.type).toBe("image/png");
  });

  it("deletePhotosExcept는 keepKey 외 사진을 지운다", async () => {
    await savePhoto("a", new Blob(["a"]));
    await savePhoto("b", new Blob(["b"]));
    await deletePhotosExcept("a");
    expect(await loadPhoto("a")).not.toBeNull();
    expect(await loadPhoto("b")).toBeNull();
    await deletePhotosExcept(null);
    expect(await loadPhoto("a")).toBeNull();
  });
});

describe("indexedDB 없음", () => {
  it("모든 함수가 throw하지 않고 false/null", async () => {
    vi.stubGlobal("indexedDB", undefined);
    try {
      expect(await saveState(sampleState())).toBe(false);
      expect(await loadState()).toBeNull();
      expect(await savePhoto("a", new Blob(["a"]))).toBe(false);
      expect(await loadPhoto("a")).toBeNull();
      await expect(deletePhotosExcept(null)).resolves.toBeUndefined();
      const saver = createDebouncedSaver(100);
      saver.save(sampleState());
      await expect(saver.flush()).resolves.toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("createDebouncedSaver", () => {
  it("여러 번 호출해도 delay 뒤 마지막 상태만 1번 저장", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    const saver = createDebouncedSaver(500);
    saver.save(sampleState("1"));
    saver.save(sampleState("2"));
    saver.save(sampleState("3"));
    vi.advanceTimersByTime(499);
    expect(put).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await saver.flush();
    expect((await loadState())?.texts[0].text).toBe("3");
  });

  it("flush는 타이머를 기다리지 않고 즉시 저장", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    const saver = createDebouncedSaver(10_000);
    saver.save(sampleState("a"));
    saver.save(sampleState("b"));
    await saver.flush();
    expect(put).toHaveBeenCalledTimes(1);
    expect((await loadState())?.texts[0].text).toBe("b");
    vi.advanceTimersByTime(10_000); // 취소된 타이머는 다시 저장하지 않는다
    expect(put).toHaveBeenCalledTimes(1);
  });
});
