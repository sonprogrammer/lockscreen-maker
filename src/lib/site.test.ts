import { describe, expect, it } from "vitest";
import { getSiteUrl } from "./site";

describe("getSiteUrl", () => {
  it("NEXT_PUBLIC_SITE_URL을 우선 쓰고 끝 슬래시를 제거한다", () => {
    const url = getSiteUrl({
      NEXT_PUBLIC_SITE_URL: "https://example.com/",
      VERCEL_PROJECT_PRODUCTION_URL: "proj.vercel.app",
    });
    expect(url.href).toBe("https://example.com/");
    expect(url.origin).toBe("https://example.com");
  });

  it("NEXT_PUBLIC_SITE_URL의 경로 끝 슬래시도 제거한다", () => {
    const url = getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://example.com/app/" });
    expect(url.href).toBe("https://example.com/app");
  });

  it("NEXT_PUBLIC_SITE_URL이 없으면 VERCEL_PROJECT_PRODUCTION_URL에 https를 붙인다", () => {
    const url = getSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "proj.vercel.app" });
    expect(url.href).toBe("https://proj.vercel.app/");
  });

  it("둘 다 없으면 localhost:3000", () => {
    expect(getSiteUrl({}).href).toBe("http://localhost:3000/");
  });

  it("NEXT_PUBLIC_SITE_URL 형식이 잘못되면 다음 후보로 넘어간다", () => {
    expect(
      getSiteUrl({
        NEXT_PUBLIC_SITE_URL: "not a url",
        VERCEL_PROJECT_PRODUCTION_URL: "proj.vercel.app",
      }).href,
    ).toBe("https://proj.vercel.app/");
    expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "example.com" }).href).toBe(
      "http://localhost:3000/",
    );
  });

  it("빈 문자열은 없는 것으로 본다", () => {
    expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "" }).href).toBe(
      "http://localhost:3000/",
    );
  });
});
