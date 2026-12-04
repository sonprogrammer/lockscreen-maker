export const SITE_NAME = "Lockscreen-maker";
export const SITE_TITLE = "잠금화면 만들기";
export const SITE_DESCRIPTION =
  "사진에 글자를 올려 내 아이폰에 딱 맞는 잠금화면을 만들어요. 사진은 기기 밖으로 전송되지 않아요.";

function parseHttpUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value.replace(/\/+$/, ""));
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

// metadataBase용 사이트 URL. 우선순위:
// 1) env.NEXT_PUBLIC_SITE_URL (끝 슬래시 제거, 형식이 잘못되면 다음으로)
// 2) env.VERCEL_PROJECT_PRODUCTION_URL → `https://${값}` (Vercel 시스템 변수, 프로토콜 없음)
// 3) "http://localhost:3000"
export function getSiteUrl(env: Record<string, string | undefined>): URL {
  return (
    parseHttpUrl(env.NEXT_PUBLIC_SITE_URL) ??
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? parseHttpUrl(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
      : null) ??
    new URL("http://localhost:3000")
  );
}
