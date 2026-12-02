import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import ToolTabs from "./ToolTabs";

afterEach(cleanup);

describe("ToolTabs", () => {
  it("기본은 사진 패널, 텍스트 탭을 누르면 텍스트 패널을 표시한다", async () => {
    render(<ToolTabs photoPanel={<p>사진 패널</p>} textPanel={<p>텍스트 패널</p>} />);
    expect(screen.getByText("사진 패널")).toBeInTheDocument();
    expect(screen.queryByText("텍스트 패널")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "텍스트" }));
    expect(screen.getByText("텍스트 패널")).toBeInTheDocument();
    expect(screen.queryByText("사진 패널")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "텍스트" })).toHaveAttribute("aria-selected", "true");

    await userEvent.click(screen.getByRole("tab", { name: "사진" }));
    expect(screen.getByText("사진 패널")).toBeInTheDocument();
  });
});
