import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children">;

/** Base for the line icons: 24×24, drawn with the current text color. */
function LineIcon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </LineIcon>
  );
}

export function QueueIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M4 6h16M4 12h10M4 18h7" />
      <path d="M18 14v7m-3-3 3 3 3-3" />
    </LineIcon>
  );
}

export function FolderIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    </LineIcon>
  );
}

/** The app icon (`app-icon.svg`), for the header. */
export function AppLogo(props: IconProps) {
  return (
    <svg viewBox="0 0 1024 1024" aria-hidden {...props}>
      <rect x="300" y="100" width="624" height="624" rx="128" fill="#52525b" />
      <rect x="210" y="190" width="624" height="624" rx="128" fill="#a1a1aa" />
      <rect x="120" y="280" width="624" height="624" rx="128" fill="#dc2626" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth={72}>
        <path d="M432 412V676" />
        <path d="M316 568L432 684L548 568" />
        <path d="M300 792H564" />
      </g>
    </svg>
  );
}
