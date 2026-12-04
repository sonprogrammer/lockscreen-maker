import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PhotoPanel from "./PhotoPanel";

afterEach(cleanup);

function setup(hasPhoto = false) {
  const props = {
    hasPhoto,
    onPhotoFile: vi.fn(),
    onRemovePhoto: vi.fn(),
    onResetPhoto: vi.fn(),
    backgroundColor: "#000000",
    onBackgroundChange: vi.fn(),
  };
  render(<PhotoPanel {...props} />);
  return props;
}

describe("PhotoPanel", () => {
  it("이미지 파일을 올리면 onPhotoFile(file)을 호출한다", async () => {
    const props = setup();
    const file = new File(["x"], "a.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText("사진 선택"), file);
    expect(props.onPhotoFile).toHaveBeenCalledWith(file);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("이미지가 아닌 파일은 무시하고 에러 문구를 보여준다", async () => {
    const props = setup();
    // accept 필터를 끄고 브라우저가 걸러내지 못한 경우를 흉내 낸다
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(screen.getByLabelText("사진 선택"), new File(["x"], "a.txt", { type: "text/plain" }));
    expect(props.onPhotoFile).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("이미지");
  });

  it("사진이 있으면 크기·위치 초기화·사진 제거 버튼을 보여준다", async () => {
    const props = setup(true);
    await userEvent.click(screen.getByRole("button", { name: "크기·위치 초기화" }));
    await userEvent.click(screen.getByRole("button", { name: "사진 제거" }));
    expect(props.onResetPhoto).toHaveBeenCalledTimes(1);
    expect(props.onRemovePhoto).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("캔버스에서 드래그로 이동, 모서리 핸들·두 손가락·휠로 크기 조절"),
    ).toBeInTheDocument();
  });

  it("사진이 없으면 초기화·제거 버튼이 없다", () => {
    setup(false);
    expect(screen.queryByRole("button", { name: "사진 제거" })).not.toBeInTheDocument();
  });

  it("사진이 기기 밖으로 전송되지 않는다는 안내를 보여준다", () => {
    setup();
    expect(screen.getByText("사진은 이 기기 밖으로 전송되지 않아요.")).toBeInTheDocument();
  });

  it("배경색 컨트롤은 사진 유무와 관계없이 보이고 현재 색을 보여준다", () => {
    setup(false);
    expect(screen.getByText("배경색")).toBeInTheDocument();
    expect(screen.getByLabelText("배경색")).toHaveValue("#000000");
    cleanup();
    setup(true);
    expect(screen.getByLabelText("배경색")).toBeInTheDocument();
  });

  it("배경색을 바꾸면 열기(click) 후 첫 변경만 record:true로 호출한다", () => {
    const props = setup();
    const input = screen.getByLabelText("배경색");
    fireEvent.click(input);
    fireEvent.input(input, { target: { value: "#112233" } });
    fireEvent.input(input, { target: { value: "#445566" } });
    expect(props.onBackgroundChange).toHaveBeenNthCalledWith(1, "#112233", true);
    expect(props.onBackgroundChange).toHaveBeenNthCalledWith(2, "#445566", false);
    fireEvent.click(input);
    fireEvent.input(input, { target: { value: "#778899" } });
    expect(props.onBackgroundChange).toHaveBeenNthCalledWith(3, "#778899", true);
  });
});
