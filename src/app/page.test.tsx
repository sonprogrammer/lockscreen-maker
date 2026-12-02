import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Page from "./page";

describe("Page", () => {
  it("앱 제목 heading을 보여준다", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "잠금화면 만들기" })).toBeInTheDocument();
  });
});
