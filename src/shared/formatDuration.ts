/** Formats a duration in seconds as `m:ss` or `h:mm:ss`. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = String(seconds % 60).padStart(2, "0");

  if (hours > 0) {
    return `${String(hours)}:${String(minutes).padStart(2, "0")}:${remainingSeconds}`;
  }
  return `${String(minutes)}:${remainingSeconds}`;
}
