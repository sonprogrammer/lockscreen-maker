import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FontId } from "@/types/editor";
import { createDefaultText } from "@/lib/reducer";
import { loadState, saveState } from "@/lib/persist";
import Editor from "./Editor";

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
afterEach(cleanup);

async function openTextTab() {
  await userEvent.click(await screen.findByRole("tab", { name: "텍스트" }));
}

// 텍스트 목록(ul)의 항목
function textItems() {
  return screen.queryAllByRole("listitem");
}

describe("Editor", () => {
  it("텍스트 추가 → 되돌리기 → 다시하기", async () => {
    render(<Editor fontFamilies={FAMILIES} />);
    await openTextTab();
    expect(textItems()).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "텍스트 추가" }));
    expect(textItems()).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "되돌리기" }));
    expect(textItems()).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "다시하기" }));
    expect(textItems()).toHaveLength(1);
  });

  it("텍스트 추가 후 자동 저장된다", async () => {
    render(<Editor fontFamilies={FAMILIES} />);
    await openTextTab();
    await userEvent.click(screen.getByRole("button", { name: "텍스트 추가" }));
    await waitFor(
      async () => {
        expect((await loadState())?.texts).toHaveLength(1);
      },
      { timeout: 2000 },
    );
  });

  it("저장된 상태를 복원하고 되돌리기는 비활성이다", async () => {
    await saveState({
      deviceId: "iphone-17",
      photo: null,
      texts: [{ ...createDefaultText("t1"), text: "복원된 문구" }],
      selectedTextId: null,
      backgroundColor: "#000000",
    });
    render(<Editor fontFamilies={FAMILIES} />);
    await openTextTab();
    expect(await screen.findByRole("button", { name: "복원된 문구" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "기종" })).toHaveValue("iphone-17");
    expect(screen.getByRole("button", { name: "되돌리기" })).toBeDisabled();
  });

  it("기종을 바꾸면 select 값이 바뀐다", async () => {
    render(<Editor fontFamilies={FAMILIES} />);
    const select = await screen.findByRole("combobox", { name: "기종" });
    await userEvent.selectOptions(select, "iphone-air");
    expect(select).toHaveValue("iphone-air");
  });
});
