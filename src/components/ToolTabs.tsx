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
    <div className="rounded-t-[18px] border-t border-[#e0e0e0] bg-white">
      <div role="tablist" className="mx-4 mt-3 grid grid-cols-2 rounded-full bg-[#f5f5f7] p-[3px]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={`min-h-11 rounded-full border text-sm ${
              active === t.id
                ? "border-[#e0e0e0] bg-white font-semibold text-[#1d1d1f]"
                : "border-transparent text-[#6e6e73]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {/* key로 탭 전환마다 slide-up을 다시 재생한다 */}
      <div key={active} role="tabpanel" className="max-h-[40vh] animate-slide-up overflow-y-auto px-4 pt-5 pb-6">
        {active === "photo" ? photoPanel : textPanel}
      </div>
    </div>
  );
}
