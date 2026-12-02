import type { EditorState, FontId } from "@/types/editor";
import { getDevice } from "./devices";
import { ensureFontsLoaded } from "./fonts";
import { renderWallpaper } from "./render";

export interface ExportInput {
  state: EditorState;
  photo: CanvasImageSource | null;
  fontFamilies: Record<FontId, string>;
}

function defaultCreateCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// 미리보기 캔버스가 아니라 기기 해상도 오프스크린 캔버스에 같은 renderWallpaper로 새로 그린다.
export async function renderToPngBlob(
  input: ExportInput,
  createCanvas: (w: number, h: number) => HTMLCanvasElement = defaultCreateCanvas,
): Promise<Blob> {
  const { state, photo, fontFamilies } = input;
  const { width, height } = getDevice(state.deviceId);

  const used = new Set(state.texts.map((t) => fontFamilies[t.fontId]));
  await ensureFontsLoaded([...used]);

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("캔버스 2D 컨텍스트를 만들 수 없습니다");

  renderWallpaper(ctx, state, { width, height, photo, fontFamilies, showGuides: false });

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG를 만들 수 없습니다");
  return blob;
}

export function exportFileName(deviceId: string): string {
  return `lockscreen-${deviceId}.png`;
}

// 아이폰: 공유 시트(사진 앱 저장 가능). 미지원·공유 실패 시 <a download>.
export async function deliverPng(blob: Blob, fileName: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], fileName, { type: "image/png" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (err) {
      if ((err as { name?: unknown } | null)?.name === "AbortError") return "cancelled";
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 클릭 직후 바로 revoke하면 일부 브라우저(Safari)에서 다운로드가 실패할 수 있어 조금 늦춘다
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
