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
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[#1d1d1f] active:scale-95 disabled:text-[#6e6e73] disabled:active:scale-100";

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
    <div className="flex items-center gap-1">
      <div className="relative min-w-0 flex-1 lg:max-w-80">
        <select
          aria-label="기종"
          value={deviceId}
          onChange={(e) => onDeviceChange(e.target.value)}
          className="min-h-11 w-full appearance-none truncate rounded-full border border-black/8 bg-white py-2 pr-11 pl-4 text-sm text-[#1d1d1f]"
        >
          {DEVICES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-[#6e6e73]">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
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
        className="min-h-11 shrink-0 rounded-full bg-[#0066cc] px-5 text-[17px] text-white active:scale-95 disabled:bg-[#e0e0e0] disabled:text-[#6e6e73] disabled:active:scale-100"
      >
        {exporting ? "저장 중…" : "저장"}
      </button>
    </div>
  );
}
