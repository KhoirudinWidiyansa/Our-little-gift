import Link from "next/link";

/**
 * Logo system (design.md §11): dua benda langit mengorbit bersama.
 * Mark dipakai sendirian atau bersama wordmark.
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="20"
        stroke="#D6B77B"
        strokeWidth="0.8"
        opacity="0.7"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="20"
        ry="7"
        stroke="#D6B77B"
        strokeWidth="0.8"
        opacity="0.5"
        transform="rotate(-24 24 24)"
      />
      <path
        d="M29 13a10 10 0 1 0 6 12.5A8 8 0 0 1 29 13Z"
        stroke="#A85D75"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M33 17.5v4M31 19.5h4"
        stroke="#D6B77B"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="30" r="1.6" fill="#A85D75" />
      <path
        d="M14 25.5v3.5M11.8 27.2h4.4"
        stroke="#D6B77B"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5"
      aria-label="Our Little Universe — Home"
    >
      <LogoMark size={36} />
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="font-serif text-lg font-semibold tracking-tight text-deep-burgundy">
            Our Little Universe
          </span>
          <span className="mt-0.5 font-sans text-[10px] uppercase tracking-[0.22em] text-dusty-rose">
            Ruang kita berdua
          </span>
        </span>
      )}
    </Link>
  );
}
