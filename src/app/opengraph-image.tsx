import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "Lockscreen-maker — Make your iPhone lock screen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// satori 기본 글꼴에 한글이 없어 이미지 안 글자는 라틴 문자만 쓴다.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#f5f5f7",
          padding: "0 120px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, color: "#1d1d1f", letterSpacing: -2 }}>
            Lockscreen-maker
          </div>
          <div style={{ fontSize: 36, color: "#6e6e73", marginTop: 16 }}>
            Make your iPhone lock screen
          </div>
        </div>
        <div
          style={{
            width: 250,
            height: 510,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#000000",
            borderRadius: 44,
            boxShadow: "3px 5px 30px rgba(0,0,0,0.22)",
            padding: "70px 0 22px",
          }}
        >
          <div style={{ fontSize: 84, fontWeight: 700, color: "#ffffff", letterSpacing: -2 }}>
            9:41
          </div>
          <div style={{ width: 90, height: 8, borderRadius: 4, background: "#0066cc" }} />
        </div>
      </div>
    ),
    size,
  );
}
