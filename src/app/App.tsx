import { SearchPanel } from "@/modules/search";

export function App() {
  return (
    <main className="flex h-full flex-col">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-lg font-semibold tracking-tight">YouTube Batch Downloader</h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col p-6">
        <SearchPanel />
      </div>
    </main>
  );
}
