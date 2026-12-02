import type { FontId } from "@/types/editor";

export interface FontOption {
  id: FontId;
  label: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: "pretendard", label: "Pretendard" },
  { id: "nanum-myeongjo", label: "나눔명조" },
  { id: "nanum-pen", label: "나눔손글씨 펜" },
  { id: "gowun-dodum", label: "고운돋움" },
  { id: "black-han-sans", label: "검은고딕" },
];

// 캔버스에 그리기 전에 글꼴 로딩을 기다린다. 실패·타임아웃이어도 렌더가 멈추지 않도록 항상 resolve한다.
export async function ensureFontsLoaded(families: string[], timeoutMs = 3000): Promise<void> {
  const fonts = typeof document === "undefined" ? undefined : document.fonts;
  if (!fonts) return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  const loads = Promise.all(families.map((f) => fonts.load(`16px ${f}`, "가A"))).then(
    () => undefined,
    () => undefined,
  );
  await Promise.race([loads, timeout]);
  clearTimeout(timer);
}
