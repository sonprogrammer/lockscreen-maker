import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS가 모서리를 둥글게 깎으므로 바탕은 꽉 찬 정사각형. icon.svg와 같은 휴대폰 모티프.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0066cc",
        }}
      >
        <div
          style={{
            width: 76,
            height: 128,
            display: "flex",
            justifyContent: "center",
            border: "11px solid #ffffff",
            borderRadius: 20,
            paddingTop: 20,
          }}
        >
          <div style={{ width: 30, height: 11, borderRadius: 6, background: "#ffffff" }} />
        </div>
      </div>
    ),
    size,
  );
}
