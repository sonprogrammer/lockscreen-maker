import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import TopBar from "./TopBar";

afterEach(cleanup);

function setup(overrides: Partial<Parameters<typeof TopBar>[0]> = {}) {
  const props = {
    deviceId: "iphone-15",
    onDeviceChange: vi.fn(),
    canUndo: true,
    canRedo: true,
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onExport: vi.fn(),
    exporting: false,
    ...overrides,
  };
  render(<TopBar {...props} />);
  return props;
}

describe("TopBar", () => {
  it("기종을 바꾸면 onDeviceChange(id)를 호출한다", async () => {
    const props = setup();
    await userEvent.selectOptions(screen.getByLabelText("기종"), "iphone-air");
    expect(props.onDeviceChange).toHaveBeenCalledWith("iphone-air");
  });

  it("canUndo=false면 되돌리기 버튼이 비활성이다", () => {
    setup({ canUndo: false });
    expect(screen.getByRole("button", { name: "되돌리기" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "다시하기" })).toBeEnabled();
  });

  it("exporting이면 저장 버튼이 비활성이고 '저장 중…'을 표시한다", () => {
    setup({ exporting: true });
    expect(screen.getByRole("button", { name: "저장 중…" })).toBeDisabled();
  });

  it("저장 버튼 클릭 시 onExport를 호출한다", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(props.onExport).toHaveBeenCalledTimes(1);
  });
});
