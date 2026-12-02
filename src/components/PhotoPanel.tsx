"use client";

import { useState, type ChangeEvent } from "react";

interface PhotoPanelProps {
  hasPhoto: boolean;
  onPhotoFile: (file: File) => void;
  onRemovePhoto: () => void;
  onResetPhoto: () => void; // scale 1, offset 0
}

const TOOL_BUTTON = "min-h-11 rounded-md px-3 text-sm text-neutral-300 hover:bg-neutral-800";

export default function PhotoPanel({ hasPhoto, onPhotoFile, onRemovePhoto, onResetPhoto }: PhotoPanelProps) {
  const [error, setError] = useState<string | null>(null);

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
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-amber-500 px-4 font-medium text-black hover:bg-amber-400">
        {hasPhoto ? "사진 변경" : "사진 선택"}
        <input type="file" accept="image/*" aria-label="사진 선택" className="sr-only" onChange={handleChange} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-[#ef4444]">
          {error}
        </p>
      )}
      {hasPhoto && (
        <>
          <div className="flex gap-2">
            <button type="button" onClick={onResetPhoto} className={TOOL_BUTTON}>
              위치 초기화
            </button>
            <button type="button" onClick={onRemovePhoto} className={TOOL_BUTTON}>
              사진 제거
            </button>
          </div>
          <p className="text-sm text-neutral-400">캔버스에서 드래그·두 손가락으로 조절</p>
        </>
      )}
    </div>
  );
}
