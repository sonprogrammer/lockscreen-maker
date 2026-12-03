import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Page from "./page";

// next/font는 Next 빌드 밖(vitest)에서 동작하지 않는다
vi.mock("./fonts", () => ({
  FONT_FAMILIES: {
    pretendard: "Pretendard",
    "nanum-myeongjo": "Nanum Myeongjo",
    "nanum-pen": "Nanum Pen Script",
    "gowun-dodum": "Gowun Dodum",
    "black-han-sans": "Black Han Sans",
  },
}));

describe("Page", () => {
  it("앱 제목 heading을 보여준다", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "Lockscreen-maker" })).toBeInTheDocument();
  });
});
