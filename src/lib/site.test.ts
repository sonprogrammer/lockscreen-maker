import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_URL, getSiteUrl } from "./site";

describe("getSiteUrl", () => {
  it("NEXT_PUBLIC_SITE_URL을 우선 쓰고 끝 슬래시를 제거한다", () => {
    const url = getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://example.com/" });
    expect(url.href).toBe("https://example.com/");
    expect(url.origin).toBe("https://example.com");
  });

  it("NEXT_PUBLIC_SITE_URL의 경로 끝 슬래시도 제거한다", () => {
    const url = getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://example.com/app/" });
    expect(url.href).toBe("https://example.com/app");
  });

  it("NEXT_PUBLIC_SITE_URL이 없으면 배포 주소(DEFAULT_SITE_URL)", () => {
    expect(DEFAULT_SITE_URL).toBe("https://lockscreen-maker.ods04138.workers.dev");
    expect(getSiteUrl({}).href).toBe("https://lockscreen-maker.ods04138.workers.dev/");
  });

  it("NEXT_PUBLIC_SITE_URL 형식이 잘못되면 배포 주소를 쓴다", () => {
    expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "not a url" }).href).toBe(`${DEFAULT_SITE_URL}/`);
    expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "example.com" }).href).toBe(`${DEFAULT_SITE_URL}/`);
  });

  it("빈 문자열은 없는 것으로 본다", () => {
    expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "" }).href).toBe(`${DEFAULT_SITE_URL}/`);
  });
});
