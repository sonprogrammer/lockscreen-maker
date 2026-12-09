"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import type { EditorState, FontId, PhotoLayer } from "@/types/editor";
import type { EditorAction } from "@/lib/reducer";
import { getDevice } from "@/lib/devices";
import { EDITOR_CARET_PAD, LINE_HEIGHT, hitTestPhotoHandle, hitTestText, textEditorBox } from "@/lib/geometry";
import type { PhotoCorner } from "@/lib/geometry";
import {
  clientToNorm,
  distance,
  dragPhoto,
  dragText,
  pinchPhoto,
  resizePhotoByHandle,
} from "@/lib/gestures";
import { renderWallpaper } from "@/lib/render";

interface CanvasStageProps {
  state: EditorState;
  photo: CanvasImageSource | null;
  fontFamilies: Record<FontId, string>;
  redrawKey?: number; // 글꼴 로딩 완료 등 외부 사유로 다시 그릴 때 증가
  onAction: (action: EditorAction, record: boolean) => void;
}

interface Point {
  x: number;
  y: number;
}

// 제스처 시작 시점 값을 기준으로 계산한다(누적 오차 방지)
type Gesture =
  | { kind: "none" }
  | {
      kind: "text";
      id: string;
      startX: number;
      startY: number;
      startPointer: Point;
      startClient: Point;
      wasSelected: boolean; // 이미 선택된 텍스트를 누른 경우: 움직이지 않고 떼면 편집을 시작한다
    }
  | { kind: "photo"; startPhoto: PhotoLayer; startPointer: Point }
  | { kind: "pinch"; startPhoto: PhotoLayer; startDist: number }
  | { kind: "resize"; startPhoto: PhotoLayer; startPointer: Point /* 기기 px */ };

const WHEEL_MERGE_MS = 300;
const HANDLE_HIT_CSS_PX = 22; // 44px 터치 영역의 절반
const TAP_SLOP_CSS_PX = 8; // 이 거리 안에서 떼면 드래그가 아니라 탭

const HANDLE_CURSOR: Record<PhotoCorner, string> = {
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
};

export default function CanvasStage({ state, photo, fontFamilies, redrawKey, onAction }: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const pointers = useRef(new Map<number, Point>()); // 누르고 있는 포인터의 client 좌표
  const gesture = useRef<Gesture>({ kind: "none" });
  const recorded = useRef(false); // 이번 제스처(누름~뗌)에서 record:true를 보냈는지
  const lastWheel = useRef(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const editRecorded = useRef(false); // 이번 편집에서 record:true를 보냈는지(편집 한 번 = undo 한 번)

  const device = getDevice(state.deviceId);
  const aspect = device.width / device.height;
  const displayW = Math.min(box.width, box.height * aspect);
  const displayH = displayW / aspect;
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const pixelW = Math.round(displayW * dpr);
  const pixelH = Math.round(displayH * dpr);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || pixelW === 0 || pixelH === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderWallpaper(ctx, state, { width: pixelW, height: pixelH, photo, fontFamilies, showGuides: true });
  }, [state, photo, fontFamilies, redrawKey, pixelW, pixelH]);

  // 휠은 기본 스크롤을 막아야 해서 passive:false 네이티브 리스너로 붙인다
  useEffect(() => {
    const canvas = canvasRef.current;
    const current = state.photo;
    if (!canvas || !current) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = pinchPhoto(current, 1, Math.exp(-e.deltaY * 0.001), device.width, device.height);
      if (next.scale === current.scale) return;
      const now = Date.now();
      const record = now - lastWheel.current > WHEEL_MERGE_MS;
      lastWheel.current = now;
      onAction({ type: "UPDATE_PHOTO", patch: next }, record);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [state.photo, device.width, device.height, onAction]);

  function toDevicePx(rect: DOMRect, p: Point): Point {
    const norm = clientToNorm(p.x, p.y, rect);
    return { x: norm.x * device.width, y: norm.y * device.height };
  }

  // 핸들이 보이는 상태(사진 있음 + 선택 텍스트 없음)에서만 판정한다
  function hitHandle(rect: DOMRect, devicePx: Point): PhotoCorner | null {
    if (!state.photo || state.selectedTextId !== null || rect.width === 0) return null;
    const radiusPx = (HANDLE_HIT_CSS_PX * device.width) / rect.width;
    return hitTestPhotoHandle(state.photo, devicePx.x, devicePx.y, radiusPx, device.width, device.height);
  }

  function startSinglePointer(canvas: HTMLCanvasElement, p: Point) {
    const rect = canvas.getBoundingClientRect();
    const devicePx = toDevicePx(rect, p);
    if (state.photo && hitHandle(rect, devicePx)) {
      gesture.current = { kind: "resize", startPhoto: state.photo, startPointer: devicePx };
      return;
    }
    const norm = clientToNorm(p.x, p.y, rect);
    const ctx = canvas.getContext("2d");
    const hitId = ctx
      ? hitTestText(ctx, state.texts, fontFamilies, norm.x * pixelW, norm.y * pixelH, pixelW, pixelH)
      : null;
    const hit = state.texts.find((t) => t.id === hitId);
    onAction({ type: "SELECT_TEXT", id: hit ? hit.id : null }, false);
    if (hit) {
      gesture.current = {
        kind: "text",
        id: hit.id,
        startX: hit.x,
        startY: hit.y,
        startPointer: norm,
        startClient: p,
        wasSelected: hit.id === state.selectedTextId,
      };
    } else if (state.photo) {
      gesture.current = { kind: "photo", startPhoto: state.photo, startPointer: norm };
    } else {
      gesture.current = { kind: "none" };
    }
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget;
    canvas.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 1) {
      recorded.current = false;
      startSinglePointer(canvas, { x: e.clientX, y: e.clientY });
    } else if (pointers.current.size === 2) {
      // 텍스트 드래그 중이었어도 핀치로 전환한다
      const [a, b] = [...pointers.current.values()];
      gesture.current = state.photo
        ? { kind: "pinch", startPhoto: state.photo, startDist: distance(a, b) }
        : { kind: "none" };
    }
  }

  // 첫 실제 변경만 기록한다. 시작값과 같은(clamp로 막힌) 이동은 기록 전이면 건너뛴다
  function emit(action: EditorAction, unchanged: boolean) {
    if (!recorded.current && unchanged) return;
    onAction(action, !recorded.current);
    recorded.current = true;
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.has(e.pointerId)) {
      // 버튼을 누르지 않은 마우스 hover: 리렌더 없이 DOM style로 커서만 바꾼다
      if (e.pointerType === "mouse") {
        const canvas = e.currentTarget;
        const rect = canvas.getBoundingClientRect();
        const corner = hitHandle(rect, toDevicePx(rect, { x: e.clientX, y: e.clientY }));
        canvas.style.cursor = corner ? HANDLE_CURSOR[corner] : "";
      }
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const rect = e.currentTarget.getBoundingClientRect();

    if (g.kind === "text" || g.kind === "photo") {
      const norm = clientToNorm(e.clientX, e.clientY, rect);
      const dx = norm.x - g.startPointer.x;
      const dy = norm.y - g.startPointer.y;
      if (g.kind === "text") {
        const pos = dragText(g.startX, g.startY, dx, dy);
        emit({ type: "UPDATE_TEXT", id: g.id, patch: pos }, pos.x === g.startX && pos.y === g.startY);
      } else {
        const p = dragPhoto(g.startPhoto, dx, dy, device.width, device.height);
        emit(
          { type: "UPDATE_PHOTO", patch: p },
          p.offsetX === g.startPhoto.offsetX && p.offsetY === g.startPhoto.offsetY,
        );
      }
    } else if (g.kind === "resize") {
      const current = toDevicePx(rect, { x: e.clientX, y: e.clientY });
      const p = resizePhotoByHandle(g.startPhoto, g.startPointer, current, device.width, device.height);
      emit(
        { type: "UPDATE_PHOTO", patch: p },
        p.scale === g.startPhoto.scale &&
          p.offsetX === g.startPhoto.offsetX &&
          p.offsetY === g.startPhoto.offsetY,
      );
    } else if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      const p = pinchPhoto(g.startPhoto, g.startDist, distance(a, b), device.width, device.height);
      emit(
        { type: "UPDATE_PHOTO", patch: p },
        p.scale === g.startPhoto.scale &&
          p.offsetX === g.startPhoto.offsetX &&
          p.offsetY === g.startPhoto.offsetY,
      );
    }
  }

  // iOS는 탭 처리 중에 동기로 focus해야 키보드를 띄우므로, 입력란을 바로 그린 뒤 이 자리에서 포커스한다
  function startEditing(id: string) {
    editRecorded.current = false;
    flushSync(() => setEditingId(id));
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }

  function handlePointerEnd(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (
      e.type === "pointerup" &&
      pointers.current.size === 0 &&
      g.kind === "text" &&
      g.wasSelected &&
      distance(g.startClient, { x: e.clientX, y: e.clientY }) <= TAP_SLOP_CSS_PX
    ) {
      startEditing(g.id);
    }
    // 핀치 중 한 손가락을 떼면 남은 손가락으로 이어서 움직이지 않는다(튀는 것 방지)
    if (pointers.current.size < 2) gesture.current = { kind: "none" };
  }

  // 선택이 바뀌거나 텍스트가 사라지면(undo 등) 편집을 끝낸다
  const editing =
    editingId !== null && editingId === state.selectedTextId ? state.texts.find((t) => t.id === editingId) : undefined;
  if (editingId !== null && !editing) setEditingId(null);
  const editorCtx = editing && displayH > 0 ? canvasRef.current?.getContext("2d") : null;
  const editorBox =
    editing && editorCtx ? textEditorBox(editorCtx, editing, fontFamilies[editing.fontId], displayW, displayH) : null;

  return (
    <div ref={containerRef} className="flex h-full w-full items-center justify-center overflow-hidden">
      <div className="relative" style={{ width: displayW, height: displayH }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="잠금화면 미리보기"
          width={pixelW}
          height={pixelH}
          className="touch-none shadow-[3px_5px_30px_rgba(0,0,0,0.22)]"
          style={{ width: displayW, height: displayH }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        />
        {editing && editorBox && (
          // 글자는 투명하고 커서·선택 영역만 보인다. 실제 글자는 캔버스(renderWallpaper)가 그대로 그린다
          <textarea
            ref={editorRef}
            aria-label="텍스트 편집"
            value={editing.text}
            wrap="off"
            spellCheck={false}
            onChange={(e) => {
              onAction({ type: "UPDATE_TEXT", id: editing.id, patch: { text: e.target.value } }, !editRecorded.current);
              editRecorded.current = true;
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.blur();
            }}
            onBlur={() => setEditingId(null)}
            className="absolute resize-none overflow-hidden border-0 bg-transparent text-transparent outline-none"
            style={{
              left: editorBox.left,
              top: editorBox.top,
              width: editorBox.width,
              height: editorBox.height,
              padding: `0 ${EDITOR_CARET_PAD}px`,
              font: `${editorBox.fontSize}px/${LINE_HEIGHT} ${fontFamilies[editing.fontId]}`,
              textAlign: editing.align,
              caretColor: editing.color,
              transform: `rotate(${editing.rotation}deg) scale(${editorBox.scale})`,
            }}
          />
        )}
      </div>
    </div>
  );
}
