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

// Cloudflare Workers 배포 주소. 정적 자산 전용 Worker라 대시보드에서 변수를 넣을 수 없어 코드에 둔다.
export const DEFAULT_SITE_URL = "https://lockscreen-maker.ods04138.workers.dev";

// metadataBase용 사이트 URL. 우선순위:
// 1) env.NEXT_PUBLIC_SITE_URL (도메인을 바꿀 때 빌드 환경변수로 덮어쓴다. 끝 슬래시 제거, 형식이 잘못되면 무시)
// 2) DEFAULT_SITE_URL
export function getSiteUrl(env: Record<string, string | undefined>): URL {
  return parseHttpUrl(env.NEXT_PUBLIC_SITE_URL) ?? new URL(DEFAULT_SITE_URL);
}
