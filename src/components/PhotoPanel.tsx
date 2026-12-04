"use client";

import { useRef, useState, type ChangeEvent } from "react";

interface PhotoPanelProps {
  hasPhoto: boolean;
  onPhotoFile: (file: File) => void;
  onRemovePhoto: () => void;
  onResetPhoto: () => void; // scale 1, offset 0
  backgroundColor: string; // #rrggbb
  onBackgroundChange: (color: string, record: boolean) => void;
}

const LABEL = "text-sm font-semibold text-[#1d1d1f]";
const TOOL_BUTTON =
  "min-h-11 rounded-[11px] border-[3px] border-[#f0f0f0] bg-[#fafafc] px-4 text-sm text-[#333333] active:scale-95";

export default function PhotoPanel({
  hasPhoto,
  onPhotoFile,
  onRemovePhoto,
  onResetPhoto,
  backgroundColor,
  onBackgroundChange,
}: PhotoPanelProps) {
  const [error, setError] = useState<string | null>(null);
  // 색 선택기를 연 뒤 연속 변경은 첫 변경만 기록해 undo 한 번에 되돌린다 (TextPanel과 같은 규칙)
  const fresh = useRef(true);
  const begin = () => {
    fresh.current = true;
  };

  function handleBackground(color: string) {
    onBackgroundChange(color, fresh.current);
    fresh.current = false;
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 파일을 다시 골라도 change가 나도록
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("이미지 파일만 사용할 수 있습니다.");
      return;
    }
    setError(null);
    onPhotoFile(file);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6e6e73]">사진은 이 기기 밖으로 전송되지 않아요.</p>
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[#0066cc] px-[22px] text-[17px] text-white active:scale-95">
        {hasPhoto ? "사진 변경" : "사진 선택"}
        <input type="file" accept="image/*" aria-label="사진 선택" className="sr-only" onChange={handleChange} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-[#d70015]">
          {error}
        </p>
      )}
      {hasPhoto && (
        <>
          <div className="flex gap-2">
            <button type="button" onClick={onResetPhoto} className={TOOL_BUTTON}>
              크기·위치 초기화
            </button>
            <button type="button" onClick={onRemovePhoto} className={TOOL_BUTTON}>
              사진 제거
            </button>
          </div>
          <p className="text-sm text-[#6e6e73]">캔버스에서 드래그로 이동, 모서리 핸들·두 손가락·휠로 크기 조절</p>
        </>
      )}
      <div className="flex items-center gap-3">
        <label htmlFor="background-color" className={LABEL}>
          배경색
        </label>
        <input
          id="background-color"
          type="color"
          aria-label="배경색"
          value={backgroundColor}
          onFocus={begin}
          onClick={begin}
          onChange={(e) => handleBackground(e.target.value)}
          className="h-11 w-11 rounded-full border border-[#e0e0e0] bg-white p-1"
        />
      </div>
    </div>
  );
}
