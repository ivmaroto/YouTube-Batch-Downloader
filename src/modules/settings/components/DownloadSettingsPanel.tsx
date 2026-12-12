import { useSettingsStore } from "../useSettingsStore";
import { DownloadFolderPicker } from "./DownloadFolderPicker";
import { QualitySelect } from "./QualitySelect";

interface DownloadSettingsPanelProps {
  /** Prevents changes while a queue is being downloaded, since they would not apply to it. */
  isLocked?: boolean;
}

export function DownloadSettingsPanel({ isLocked = false }: DownloadSettingsPanelProps) {
  const quality = useSettingsStore((state) => state.quality);
  const downloadFolder = useSettingsStore((state) => state.downloadFolder);
  const setQuality = useSettingsStore((state) => state.setQuality);
  const setDownloadFolder = useSettingsStore((state) => state.setDownloadFolder);

  return (
    <section aria-label="Download settings" className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">Download settings</h2>
      <QualitySelect value={quality} isLocked={isLocked} onChange={setQuality} />
      <DownloadFolderPicker
        folder={downloadFolder}
        isLocked={isLocked}
        onChange={setDownloadFolder}
      />
    </section>
  );
}
