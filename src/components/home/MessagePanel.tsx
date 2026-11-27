import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import type { Message, User } from "@/types";

const categoryLabels: Record<Message["category"], string> = {
  appreciation: "Apresiasi",
  thank_you: "Terima kasih",
  i_miss_you: "Rindu",
  special_moment: "Momen spesial",
  just_because: "Tanpa alasan",
  custom: "Pesan",
};

function formatSentAt(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

interface MessagePanelProps {
  message: Message | null;
  sender: User | null;
}

/** Catatan pesan terbaru dengan gaya surat bersegel. */
export function MessagePanel({ message, sender }: MessagePanelProps) {
  return (
    <section className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-blush-pink/40 p-6 shadow-[0_20px_45px_-30px_rgba(84,45,69,0.45)] sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-10 h-48 w-48 rounded-full border border-dusty-rose/20"
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 font-serif text-sm font-semibold text-dusty-rose">
            {initials(sender?.displayName ?? "Kita")}
          </span>
          <div>
            <p className="font-sans text-sm font-semibold text-deep-burgundy">
              {sender?.displayName ?? "Pasanganmu"}
            </p>
            <p className="font-sans text-[11px] text-midnight-ink/60">
              {message ? formatSentAt(message.createdAt) : "Belum ada pesan"}
            </p>
          </div>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-dusty-rose text-cosmic-cream">
          <Icon name="mail" size={16} />
        </span>
      </div>

      <div className="relative mt-5 flex-1 rounded-[1.25rem] border border-white/70 bg-white/85 p-5 backdrop-blur-sm">
        <span className="absolute right-3 top-2 font-hand text-lg text-dusty-rose/40">
          № {message ? message.id.replace(/\D/g, "").padStart(3, "0") : "000"}
        </span>

        {message ? (
          <>
            <p className="pr-10 font-sans text-[10px] uppercase tracking-[0.2em] text-stardust-gold">
              {categoryLabels[message.category]}
            </p>
            <p className="mt-2 font-hand text-xl leading-relaxed text-midnight-ink sm:text-2xl">
              &ldquo;{message.content}&rdquo;
            </p>
            <p className="mt-3 text-right font-hand text-lg text-dusty-rose">
              — untukmu, selalu
            </p>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-6 text-center">
            <FourPointStar size={20} className="text-stardust-gold" />
            <p className="font-serif text-lg text-deep-burgundy">
              Kotak surat masih tenang
            </p>
            <p className="max-w-[15rem] font-sans text-sm text-midnight-ink/60">
              Tulis pesan pertama untuk pasanganmu.
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <Link
          href="/messages"
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-dusty-rose px-4 py-2.5 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
        >
          <Icon name="send" size={15} />
          Balas di Our Messages
        </Link>
        <Link
          href="/messages"
          className="flex items-center justify-center gap-1.5 rounded-full bg-white/70 px-4 py-2.5 font-sans text-sm text-deep-burgundy transition hover:bg-white"
        >
          <Icon name="book" size={15} className="text-stardust-gold" />
          Simpan
        </Link>
      </div>
    </section>
  );
}
