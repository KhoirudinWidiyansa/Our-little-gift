import Link from "next/link";
import { FourPointStar, OrbitBackdrop } from "@/components/home/SectionHeading";
import { Icon, type IconName } from "@/components/ui/Icon";

interface FeaturePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  icon: IconName;
  points: string[];
  note: string;
}

/**
 * Halaman fitur yang desainnya sudah disiapkan, tetapi alurnya
 * diimplementasikan pada User Story berikutnya. Isi mengikuti PRD.
 */
export function FeaturePlaceholder({
  eyebrow,
  title,
  description,
  icon,
  points,
  note,
}: FeaturePlaceholderProps) {
  return (
    <div className="relative flex flex-col gap-8 py-2">
      <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-midnight-ink/50">
        <Link href="/" className="transition hover:text-dusty-rose">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-deep-burgundy/70">{title}</span>
      </div>

      <section className="relative overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-white/70 p-6 shadow-[0_20px_45px_-30px_rgba(84,45,69,0.4)] sm:p-10">
        <OrbitBackdrop className="-right-24 -top-24 h-72 w-72 text-deep-burgundy/10" />

        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-blush-pink/40 px-3 py-1 font-sans text-[10px] uppercase tracking-[0.2em] text-dusty-rose">
              <FourPointStar size={11} className="text-stardust-gold" />
              {eyebrow}
            </span>

            <h1 className="font-serif text-4xl font-semibold leading-tight text-deep-burgundy">
              {title}
            </h1>
            <p className="max-w-xl font-sans text-sm leading-relaxed text-midnight-ink/70 sm:text-base">
              {description}
            </p>

            <ul className="mt-1 flex flex-col gap-2">
              {points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 font-sans text-sm text-midnight-ink/70"
                >
                  <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blush-pink/60 text-[10px] text-dusty-rose">
                    ✦
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-dashed border-dusty-rose/40 px-4 py-2 font-sans text-xs text-dusty-rose">
                <Icon name="sparkles" size={14} />
                Sedang disiapkan
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-full bg-dusty-rose px-5 py-2.5 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
              >
                <Icon name="home" size={15} />
                Kembali ke Home
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-[1.5rem] border border-deep-burgundy/10 bg-gradient-to-br from-blush-pink/70 via-cosmic-cream to-stardust-gold/25 sm:h-72">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,0.85),transparent_60%)]" />
              <div className="relative flex flex-col items-center gap-3 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-dusty-rose/30 bg-white/60 text-dusty-rose">
                  <Icon name={icon} size={28} />
                </span>
                <p className="font-hand text-2xl text-deep-burgundy/80">
                  segera di orbit kita
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <p className="max-w-3xl rounded-2xl bg-cosmic-cream/70 px-4 py-3 font-sans text-xs leading-relaxed text-midnight-ink/60">
        {note}
      </p>
    </div>
  );
}
