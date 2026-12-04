import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditorState, FontId } from "@/types/editor";
import { createDefaultText, editorReducer, type EditorAction } from "@/lib/reducer";
import TextPanel from "./TextPanel";

afterEach(cleanup);

const FAMILIES: Record<FontId, string> = {
  pretendard: "Pretendard",
  "nanum-myeongjo": "Nanum Myeongjo",
  "nanum-pen": "Nanum Pen Script",
  "gowun-dodum": "Gowun Dodum",
  "black-han-sans": "Black Han Sans",
};

// 테스트용 부모: 실제 Editor처럼 상태를 소유하고 onAction을 reducer에 넘긴다
function Harness({ initial, spy }: { initial: EditorState; spy: (a: EditorAction, r: boolean) => void }) {
  const [state, setState] = useState(initial);
  return (
    <TextPanel
      texts={state.texts}
      selectedTextId={state.selectedTextId}
      fontFamilies={FAMILIES}
      newId={() => "new-id"}
      onAction={(a, r) => {
        spy(a, r);
        setState((s) => editorReducer(s, a));
      }}
    />
  );
}

function withText(text = ""): EditorState {
  return {
    deviceId: "iphone-15",
    photo: null,
    texts: [{ ...createDefaultText("t1"), text }],
    selectedTextId: "t1",
    backgroundColor: "#000000",
  };
}

describe("TextPanel", () => {
  it("텍스트 추가 → ADD_TEXT(newId 결과, record:true)", async () => {
    const spy = vi.fn();
    render(<Harness initial={{ ...withText(), texts: [], selectedTextId: null }} spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "텍스트 추가" }));
    expect(spy).toHaveBeenCalledWith({ type: "ADD_TEXT", id: "new-id" }, true);
  });

  it("내용을 3글자 입력하면 첫 UPDATE_TEXT만 record:true다", async () => {
    const spy = vi.fn();
    render(<Harness initial={withText()} spy={spy} />);
    await userEvent.type(screen.getByLabelText("내용"), "abc");
    const updates = spy.mock.calls.filter(([a]) => a.type === "UPDATE_TEXT");
    expect(updates).toHaveLength(3);
    expect(updates.map(([, r]) => r)).toEqual([true, false, false]);
    expect(updates[2][0]).toEqual({ type: "UPDATE_TEXT", id: "t1", patch: { text: "abc" } });
  });

  it("포커스를 다시 잡으면 첫 변경이 다시 record:true다", async () => {
    const spy = vi.fn();
    render(<Harness initial={withText()} spy={spy} />);
    const box = screen.getByLabelText("내용");
    await userEvent.type(box, "a");
    await userEvent.click(screen.getByRole("button", { name: "가운데 정렬" }));
    spy.mockClear();
    await userEvent.type(box, "b");
    expect(spy).toHaveBeenCalledWith({ type: "UPDATE_TEXT", id: "t1", patch: { text: "ab" } }, true);
  });

  it("삭제 → REMOVE_TEXT", async () => {
    const spy = vi.fn();
    render(<Harness initial={withText("hi")} spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "텍스트 삭제" }));
    expect(spy).toHaveBeenCalledWith({ type: "REMOVE_TEXT", id: "t1" }, true);
  });

  it("목록 항목을 탭하면 SELECT_TEXT(record:false)", async () => {
    const spy = vi.fn();
    const initial = withText("hi");
    render(<Harness initial={{ ...initial, selectedTextId: null }} spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "hi" }));
    expect(spy).toHaveBeenCalledWith({ type: "SELECT_TEXT", id: "t1" }, false);
  });

  it("선택된 텍스트가 없으면 편집 폼이 없다", () => {
    render(<Harness initial={{ ...withText("hi"), selectedTextId: null }} spy={vi.fn()} />);
    expect(screen.queryByLabelText("내용")).not.toBeInTheDocument();
  });

  it("글꼴 항목은 해당 글꼴로 표시되고 선택 시 fontId를 바꾼다", async () => {
    const spy = vi.fn();
    render(<Harness initial={withText("hi")} spy={spy} />);
    const btn = screen.getByRole("button", { name: "나눔명조" });
    expect(btn).toHaveStyle({ fontFamily: "Nanum Myeongjo" });
    await userEvent.click(btn);
    expect(spy).toHaveBeenCalledWith({ type: "UPDATE_TEXT", id: "t1", patch: { fontId: "nanum-myeongjo" } }, true);
  });
});
