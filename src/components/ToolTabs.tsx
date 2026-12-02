"use client";

import { useState, type ReactNode } from "react";

interface ToolTabsProps {
  photoPanel: ReactNode;
  textPanel: ReactNode;
}

type Tab = "photo" | "text";

const TABS: { id: Tab; label: string }[] = [
  { id: "photo", label: "사진" },
  { id: "text", label: "텍스트" },
];

export default function ToolTabs({ photoPanel, textPanel }: ToolTabsProps) {
  const [active, setActive] = useState<Tab>("photo");

  return (
    <div className="rounded-lg border border-neutral-800 bg-[#141414]">
      {/* key로 탭 전환마다 slide-up을 다시 재생한다 */}
      <div key={active} role="tabpanel" className="max-h-[40vh] animate-slide-up overflow-y-auto p-4">
        {active === "photo" ? photoPanel : textPanel}
      </div>
      <div role="tablist" className="flex border-t border-neutral-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={`min-h-11 flex-1 text-sm ${active === t.id ? "text-amber-500" : "text-neutral-400 hover:text-neutral-300"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
