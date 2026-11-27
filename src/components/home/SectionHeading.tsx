import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  hint?: string;
  icon: ReactNode;
  action?: ReactNode;
}

/** Judul bagian dengan eyebrow kecil dan aksi di kanan. */
export function SectionHeading({
  eyebrow,
  title,
  hint,
  icon,
  action,
}: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="flex items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.22em] text-stardust-gold">
          {icon}
          {eyebrow}
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-deep-burgundy">
          {title}
        </h2>
        {hint ? (
          <p className="mt-1 font-sans text-sm text-midnight-ink/60">{hint}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** Bintang empat sudut khas brand. */
export function FourPointStar({
  size = 16,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2c.6 5.2 4.2 8.8 9.4 9.4-5.2.6-8.8 4.2-9.4 9.4-.6-5.2-4.2-8.8-9.4-9.4C7.8 10.8 11.4 7.2 12 2Z" />
    </svg>
  );
}

/** Cincin orbit tipis sebagai latar dekoratif. */
export function OrbitBackdrop({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
    >
      <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="0.5" />
      <circle
        cx="100"
        cy="100"
        r="64"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeDasharray="2 4"
      />
      <ellipse
        cx="100"
        cy="100"
        rx="88"
        ry="30"
        stroke="currentColor"
        strokeWidth="0.5"
        transform="rotate(-22 100 100)"
      />
      <circle cx="170" cy="58" r="1.8" fill="currentColor" />
      <circle cx="34" cy="118" r="1.2" fill="currentColor" />
    </svg>
  );
}

/** Tautan teks dengan panah yang bergeser saat hover. */
export function ArrowLink({
  href,
  children,
  icon,
}: {
  href: string;
  children: ReactNode;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex shrink-0 items-center gap-1.5 font-sans text-sm font-medium text-dusty-rose transition hover:text-deep-burgundy"
    >
      {icon}
      <span>{children}</span>
      <Icon
        name="arrow-right"
        size={15}
        className="transition-transform group-hover:translate-x-1"
      />
    </Link>
  );
}
