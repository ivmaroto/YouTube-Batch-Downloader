import { useId } from "react";

import { isVideoQuality, QUALITY_OPTIONS } from "../qualityOptions";
import type { VideoQuality } from "../types";

interface QualitySelectProps {
  value: VideoQuality;
  isLocked: boolean;
  onChange: (quality: VideoQuality) => void;
}

export function QualitySelect({ value, isLocked, onChange }: QualitySelectProps) {
  const id = useId();
  const selected = QUALITY_OPTIONS.find((option) => option.value === value);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-zinc-400">
        Quality
      </label>
      <select
        id={id}
        value={value}
        disabled={isLocked}
        aria-describedby={`${id}-description`}
        onChange={(event) => {
          if (isVideoQuality(event.target.value)) {
            onChange(event.target.value);
          }
        }}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm focus:border-red-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        {QUALITY_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <p id={`${id}-description`} className="text-xs text-zinc-500">
        {selected?.description}
      </p>
    </div>
  );
}
