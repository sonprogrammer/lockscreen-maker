"use client";

import { useRef } from "react";
import type { FontId, TextLayer } from "@/types/editor";
import type { EditorAction } from "@/lib/reducer";
import { FONT_OPTIONS } from "@/lib/fonts";

interface TextPanelProps {
  texts: TextLayer[];
  selectedTextId: string | null;
  fontFamilies: Record<FontId, string>;
  onAction: (action: EditorAction, record: boolean) => void;
  newId: () => string; // ADD_TEXT에 쓸 id 생성 (부모가 주입)
}

type Patch = Partial<Omit<TextLayer, "id">>;

const LABEL = "block text-sm font-semibold text-[#1d1d1f]";
const INPUT = "w-full rounded-[18px] border border-[#e0e0e0] bg-white px-4 py-3 text-[17px] text-[#1d1d1f]";
const TOOL_BUTTON = "min-h-11 min-w-11 rounded-full px-3 text-sm text-[#1d1d1f] active:scale-95";
const RANGE = "min-h-11 w-full accent-[#0066cc]";

const ALIGNS: { value: TextLayer["align"]; label: string }[] = [
  { value: "left", label: "왼쪽 정렬" },
  { value: "center", label: "가운데 정렬" },
  { value: "right", label: "오른쪽 정렬" },
];

function firstLine(text: string): string {
  return text.split("\n")[0].trim() || "(빈 텍스트)";
}

export default function TextPanel({ texts, selectedTextId, fontFamilies, onAction, newId }: TextPanelProps) {
  const selected = texts.find((t) => t.id === selectedTextId) ?? null;
  // 연속 입력(타이핑·슬라이더 드래그)은 시작 후 첫 변경만 기록해 undo 한 번에 되돌린다
  const fresh = useRef(true);
  const begin = () => {
    fresh.current = true;
  };

  function update(patch: Patch, continuous = false) {
    if (!selected) return;
    const record = continuous ? fresh.current : true;
    if (continuous) fresh.current = false;
    onAction({ type: "UPDATE_TEXT", id: selected.id, patch }, record);
  }

  // 연속 입력 컨트롤 공통 핸들러: 포커스·포인터·키 입력을 새 편집 시작으로 본다
  const continuousStart = { onFocus: begin, onPointerDown: begin, onKeyDown: begin };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onAction({ type: "ADD_TEXT", id: newId() }, true)}
        className="min-h-11 rounded-full border border-[#0066cc] px-5 text-sm text-[#0066cc] active:scale-95"
      >
        텍스트 추가
      </button>

      {texts.length > 0 && (
        <ul className="space-y-1">
          {texts.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={t.id === selectedTextId}
                onClick={() => onAction({ type: "SELECT_TEXT", id: t.id }, false)}
                className={`min-h-11 w-full truncate rounded-[18px] bg-white px-4 text-left text-sm text-[#1d1d1f] ${
                  t.id === selectedTextId ? "border-2 border-[#0071e3]" : "border border-[#e0e0e0]"
                }`}
              >
                {firstLine(t.text)}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div key={selected.id} className="space-y-4">
          <div>
            <label htmlFor="text-content" className={LABEL}>
              내용
            </label>
            <textarea
              id="text-content"
              rows={2}
              value={selected.text}
              onFocus={begin}
              onChange={(e) => update({ text: e.target.value }, true)}
              className={`${INPUT} mt-1 resize-none`}
            />
          </div>

          <div>
            <span className={LABEL}>글꼴</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {FONT_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={selected.fontId === f.id}
                  onClick={() => update({ fontId: f.id })}
                  style={{ fontFamily: fontFamilies[f.id] }}
                  className={`min-h-11 rounded-full bg-white px-2 text-[#1d1d1f] ${
                    selected.fontId === f.id ? "border-2 border-[#0071e3]" : "border border-[#e0e0e0]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="text-size" className={LABEL}>
              크기
            </label>
            <input
              id="text-size"
              type="range"
              min={0.01}
              max={0.3}
              step={0.005}
              value={selected.fontSize}
              {...continuousStart}
              onChange={(e) => update({ fontSize: Number(e.target.value) }, true)}
              className={RANGE}
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="text-color" className={LABEL}>
              색
            </label>
            <input
              id="text-color"
              type="color"
              value={selected.color}
              onFocus={begin}
              onClick={begin}
              onChange={(e) => update({ color: e.target.value }, true)}
              className="h-11 w-11 rounded-full border border-[#e0e0e0] bg-white p-1"
            />
            <div className="ml-auto flex rounded-full bg-[#f5f5f7] p-[3px]">
              {ALIGNS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  aria-label={a.label}
                  aria-pressed={selected.align === a.value}
                  onClick={() => update({ align: a.value })}
                  className={`${TOOL_BUTTON} ${selected.align === a.value ? "bg-white" : ""}`}
                >
                  <AlignIcon align={a.value} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="text-rotation" className={LABEL}>
              회전 {Math.round(selected.rotation)}°
            </label>
            <input
              id="text-rotation"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={selected.rotation}
              {...continuousStart}
              onChange={(e) => update({ rotation: Number(e.target.value) }, true)}
              className={RANGE}
            />
          </div>

          <label className="flex min-h-11 items-center gap-2 text-[17px] text-[#1d1d1f]">
            <input
              type="checkbox"
              checked={selected.shadow}
              onChange={(e) => update({ shadow: e.target.checked })}
              className="h-5 w-5 accent-[#0066cc]"
            />
            그림자
          </label>

          <div className="space-y-2">
            <label className="flex min-h-11 items-center gap-2 text-[17px] text-[#1d1d1f]">
              <input
                type="checkbox"
                checked={selected.stroke.enabled}
                onChange={(e) => update({ stroke: { ...selected.stroke, enabled: e.target.checked } })}
                className="h-5 w-5 accent-[#0066cc]"
              />
              외곽선
            </label>
            {selected.stroke.enabled && (
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label="외곽선 색"
                  value={selected.stroke.color}
                  onFocus={begin}
                  onClick={begin}
                  onChange={(e) => update({ stroke: { ...selected.stroke, color: e.target.value } }, true)}
                  className="h-11 w-11 shrink-0 rounded-full border border-[#e0e0e0] bg-white p-1"
                />
                <input
                  type="range"
                  aria-label="외곽선 두께"
                  min={0}
                  max={0.3}
                  step={0.01}
                  value={selected.stroke.width}
                  {...continuousStart}
                  onChange={(e) => update({ stroke: { ...selected.stroke, width: Number(e.target.value) } }, true)}
                  className={RANGE}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onAction({ type: "REMOVE_TEXT", id: selected.id }, true)}
            className="min-h-11 text-sm text-[#d70015]"
          >
            텍스트 삭제
          </button>
        </div>
      )}
    </div>
  );
}

function AlignIcon({ align }: { align: TextLayer["align"] }) {
  const short = { left: "M4 12h10", center: "M7 12h10", right: "M10 12h10" }[align];
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h16" />
      <path d={short} />
      <path d="M4 18h16" />
    </svg>
  );
}
