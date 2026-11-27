import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";

interface PortalCardProps {
  href: string;
  title: string;
  description: string;
  cta: string;
  badge: string;
  icon: IconName;
}

/** Kartu pintu masuk ke salah satu fitur utama (HOME-FR-02). */
export function PortalCard({
  href,
  title,
  description,
  cta,
  badge,
  icon,
}: PortalCardProps) {
  return (
    <Link
      href={href}
      className="group flex h-full min-h-52 flex-col justify-between overflow-hidden rounded-[1.75rem] border border-deep-burgundy/10 bg-white/70 p-5 shadow-[0_14px_30px_-24px_rgba(84,45,69,0.4)] transition hover:-translate-y-0.5 hover:border-dusty-rose/30 hover:bg-white"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blush-pink/60 text-dusty-rose transition-transform group-hover:scale-105">
          <Icon name={icon} size={20} />
        </span>
        <span className="rounded-full bg-cosmic-cream px-2.5 py-1 font-sans text-[10px] uppercase tracking-[0.12em] text-midnight-ink/60">
          {badge}
        </span>
      </div>

      <div className="mt-6">
        <h3 className="font-serif text-xl font-semibold text-deep-burgundy transition-colors group-hover:text-dusty-rose">
          {title}
        </h3>
        <p className="mt-1 font-sans text-sm leading-relaxed text-midnight-ink/60">
          {description}
        </p>
      </div>

      <span className="mt-5 inline-flex items-center gap-1.5 font-sans text-sm font-medium text-dusty-rose">
        {cta}
        <Icon
          name="arrow-right"
          size={15}
          className="transition-transform group-hover:translate-x-1"
        />
      </span>
    </Link>
  );
}
