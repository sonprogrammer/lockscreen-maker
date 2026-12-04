"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import type { FontId } from "@/types/editor";
import { DEFAULT_DEVICE_ID, nearestDevice } from "@/lib/devices";
import { deliverPng, exportFileName, renderToPngBlob } from "@/lib/export";
import { ensureFontsLoaded } from "@/lib/fonts";
import { canRedo, canUndo, createHistory, withHistory } from "@/lib/history";
import {
  createDebouncedSaver,
  deletePhotosExcept,
  loadPhoto,
  loadState,
  savePhoto,
} from "@/lib/persist";
import { createInitialState, editorReducer, type EditorAction } from "@/lib/reducer";
import CanvasStage from "./CanvasStage";
import PhotoPanel from "./PhotoPanel";
import TextPanel from "./TextPanel";
import ToolTabs from "./ToolTabs";
import TopBar from "./TopBar";

interface EditorProps {
  fontFamilies: Record<FontId, string>;
}

interface DecodedImage {
  image: CanvasImageSource;
  width: number;
  height: number;
}

const historyReducer = withHistory(editorReducer);
const LG_QUERY = "(min-width: 1024px)";
const PANEL = "border-b border-[#e0e0e0] px-6 py-8";

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  try {
    const bitmap = await createImageBitmap(blob);
    return { image: bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    // createImageBitmap 미지원·실패 시 <img>로 디코딩한다
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { image: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function isEditableFocused(): boolean {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export default function Editor({ fontFamilies }: EditorProps) {
  const [history, dispatch] = useReducer(historyReducer, undefined, () =>
    createHistory(createInitialState(DEFAULT_DEVICE_ID)),
  );
  const state = history.present;
  const [ready, setReady] = useState(false); // 초기화 전에는 자동 저장하지 않는다
  // 디코딩된 사진은 상태가 아니라 blobKey별로 따로 둔다(undo로 이전 사진이 돌아와도 그릴 수 있게)
  const [images, setImages] = useState<Map<string, CanvasImageSource>>(() => new Map());
  const [saver] = useState(() => createDebouncedSaver(500));
  const [redrawKey, setRedrawKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLg, setIsLg] = useState(false);

  const onAction = useCallback((action: EditorAction, record: boolean) => {
    dispatch({ type: "APPLY", action, record: action.type === "SELECT_TEXT" ? false : record });
  }, []);

  const addImage = (key: string, image: CanvasImageSource) =>
    setImages((prev) => new Map(prev).set(key, image));

  // 초기화: 저장된 상태 복원, 없으면 화면 크기로 기종 선택. 모두 record:false라 past는 비어 있다.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadState();
      if (cancelled) return;
      if (!saved) {
        const d = nearestDevice(window.screen.width, window.screen.height, window.devicePixelRatio);
        dispatch({ type: "APPLY", action: { type: "SET_DEVICE", deviceId: d.id }, record: false });
      } else {
        dispatch({ type: "APPLY", action: { type: "LOAD_STATE", state: saved }, record: false });
        if (saved.photo) {
          const key = saved.photo.blobKey;
          const blob = await loadPhoto(key);
          const decoded = blob ? await decodeImage(blob).catch(() => null) : null;
          if (cancelled) return;
          if (decoded) addImage(key, decoded.image);
          else dispatch({ type: "APPLY", action: { type: "REMOVE_PHOTO" }, record: false });
        }
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 자동 저장
  useEffect(() => {
    if (ready) saver.save(state);
  }, [ready, state, saver]);

  useEffect(() => {
    const flush = () => void saver.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [saver]);

  // 사용 중인 글꼴이 로딩되면 다시 그린다
  const usedFamilies = [...new Set(state.texts.map((t) => fontFamilies[t.fontId]))].sort().join("\n");
  useEffect(() => {
    if (!usedFamilies) return;
    let cancelled = false;
    void ensureFontsLoaded(usedFamilies.split("\n")).then(() => {
      if (!cancelled) setRedrawKey((k) => k + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [usedFamilies]);

  // PC(lg 이상)에서는 오른쪽 패널, 그 외에는 하단 탭. 패널이 DOM에 두 번 생기지 않도록 하나만 렌더한다.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(LG_QUERY);
    const update = () => setIsLg(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  // 키보드: undo/redo, 선택 텍스트 삭제
  const selectedTextId = state.selectedTextId;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? "REDO" : "UNDO" });
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedTextId && !isEditableFocused()) {
        e.preventDefault();
        onAction({ type: "REMOVE_TEXT", id: selectedTextId }, true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTextId, onAction]);

  async function handlePhotoFile(file: File) {
    setError(null);
    let decoded: DecodedImage;
    try {
      decoded = await decodeImage(file);
    } catch {
      setError("사진을 열 수 없습니다.");
      return;
    }
    const key = crypto.randomUUID();
    await savePhoto(key, file); // 저장 실패는 무시하고 편집은 계속한다(ADR-005)
    addImage(key, decoded.image);
    onAction(
      {
        type: "SET_PHOTO",
        photo: {
          blobKey: key,
          naturalWidth: decoded.width,
          naturalHeight: decoded.height,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
        },
      },
      true,
    );
    void deletePhotosExcept(key);
  }

  async function handleExport() {
    setError(null);
    setExporting(true);
    try {
      const blob = await renderToPngBlob({ state, photo, fontFamilies });
      await deliverPng(blob, exportFileName(state.deviceId));
    } catch {
      setError("이미지를 저장하지 못했습니다.");
    } finally {
      setExporting(false);
    }
  }

  const photo = state.photo ? (images.get(state.photo.blobKey) ?? null) : null;

  const photoPanel = (
    <PhotoPanel
      hasPhoto={state.photo !== null}
      onPhotoFile={(file) => void handlePhotoFile(file)}
      onRemovePhoto={() => onAction({ type: "REMOVE_PHOTO" }, true)}
      onResetPhoto={() => onAction({ type: "UPDATE_PHOTO", patch: { scale: 1, offsetX: 0, offsetY: 0 } }, true)}
      backgroundColor={state.backgroundColor}
      onBackgroundChange={(color, record) => onAction({ type: "SET_BACKGROUND", color }, record)}
    />
  );
  const textPanel = (
    <TextPanel
      texts={state.texts}
      selectedTextId={state.selectedTextId}
      fontFamilies={fontFamilies}
      onAction={onAction}
      newId={() => crypto.randomUUID()}
    />
  );

  // 초기화 전 편집이 복원 결과로 덮어써지지 않도록, 초기화가 끝난 뒤에 편집 UI를 보여준다
  if (!ready) {
    return (
      <div className="h-dvh bg-[#f5f5f7]">
        <h1 className="sr-only">Lockscreen-maker</h1>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-[#f5f5f7] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <header className="space-y-2 border-b border-black/8 bg-[#f5f5f7] px-3 py-2 lg:flex lg:items-center lg:gap-3 lg:space-y-0 lg:px-6">
        <h1 className="sr-only text-[21px] font-semibold lg:not-sr-only lg:mr-auto lg:shrink-0">Lockscreen-maker</h1>
        <div className="lg:w-[560px]">
          <TopBar
            deviceId={state.deviceId}
            onDeviceChange={(id) => onAction({ type: "SET_DEVICE", deviceId: id }, true)}
            canUndo={canUndo(history)}
            canRedo={canRedo(history)}
            onUndo={() => dispatch({ type: "UNDO" })}
            onRedo={() => dispatch({ type: "REDO" })}
            onExport={() => void handleExport()}
            exporting={exporting}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-[#d70015]">
            {error}
          </p>
        )}
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 min-w-0 flex-1 p-5 lg:p-12">
          <CanvasStage
            state={state}
            photo={photo}
            fontFamilies={fontFamilies}
            redrawKey={redrawKey}
            onAction={onAction}
          />
        </main>
        {isLg && (
          <aside className="w-[360px] shrink-0 overflow-y-auto border-l border-[#e0e0e0] bg-white">
            <section className={PANEL}>{photoPanel}</section>
            <section className={PANEL}>{textPanel}</section>
          </aside>
        )}
      </div>
      {!isLg && <ToolTabs photoPanel={photoPanel} textPanel={textPanel} />}
    </div>
  );
}
