import type { ComponentType, ReactNode, SVGProps } from "react";

interface EmptyStateProps {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  children?: ReactNode;
}

/** Placeholder for a panel with nothing to show yet, telling the user what to do next. */
export function EmptyState({ Icon, title, children }: EmptyStateProps) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-zinc-900 text-zinc-500">
        <Icon className="size-6" />
      </div>
      <p className="text-sm font-medium text-zinc-200">{title}</p>
      {children && <p className="max-w-xs text-sm text-zinc-400">{children}</p>}
    </div>
  );
}
