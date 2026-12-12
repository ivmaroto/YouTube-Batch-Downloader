import { useQueueStore } from "../useQueueStore";
import { QueueHeader } from "./QueueHeader";
import { QueueList } from "./QueueList";

export function QueuePanel() {
  const items = useQueueStore((state) => state.items);
  const remove = useQueueStore((state) => state.remove);
  const clear = useQueueStore((state) => state.clear);

  return (
    <section aria-label="Download queue" className="flex min-h-0 flex-1 flex-col gap-4">
      <QueueHeader count={items.length} onClear={clear} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length > 0 ? (
          <QueueList items={items} onRemove={remove} />
        ) : (
          <p role="status" className="py-12 text-center text-sm text-zinc-400">
            Your queue is empty. Add videos from the search results with +.
          </p>
        )}
      </div>
    </section>
  );
}
