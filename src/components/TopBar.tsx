"use client";

import { DEVICES } from "@/lib/devices";

interface TopBarProps {
  deviceId: string;
  onDeviceChange: (id: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
  exporting: boolean; // true면 내보내기 버튼 비활성 + "저장 중…"
}

const TOOL_BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-neutral-300 hover:bg-neutral-800 disabled:text-neutral-500 disabled:hover:bg-transparent";

export default function TopBar({
  deviceId,
  onDeviceChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onExport,
  exporting,
}: TopBarProps) {
  return (
    <div className="flex items-center gap-2">
      <select
        aria-label="기종"
        value={deviceId}
        onChange={(e) => onDeviceChange(e.target.value)}
        className="min-h-11 min-w-0 flex-1 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
      >
        {DEVICES.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <button type="button" aria-label="되돌리기" disabled={!canUndo} onClick={onUndo} className={TOOL_BUTTON}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
      </button>
      <button type="button" aria-label="다시하기" disabled={!canRedo} onClick={onRedo} className={TOOL_BUTTON}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </svg>
      </button>
      <button
        type="button"
        disabled={exporting}
        onClick={onExport}
        className="min-h-11 shrink-0 rounded-lg bg-amber-500 px-4 font-medium text-black hover:bg-amber-400 disabled:bg-neutral-700 disabled:text-neutral-400"
      >
        {exporting ? "저장 중…" : "저장"}
      </button>
    </div>
  );
}
