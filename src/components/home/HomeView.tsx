"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AnniversaryPanel } from "@/components/home/AnniversaryPanel";
import { DateIdeaPanel } from "@/components/home/DateIdeaPanel";
import { JourneyPanel } from "@/components/home/JourneyPanel";
import { MemoryPanel } from "@/components/home/MemoryPanel";
import { MessagePanel } from "@/components/home/MessagePanel";
import { PortalCard } from "@/components/home/PortalCard";
import { FourPointStar, SectionHeading } from "@/components/home/SectionHeading";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import { daysBetween } from "@/lib/date";
import { getHomeOverview } from "@/services/home";
import type { HomeOverview, User } from "@/types";

function greetingFor(hour: number): string {
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function CoupleBadge({
  user,
  partner,
}: {
  user: User;
  partner: User | null;
}) {
  return (
    <div className="flex items-center gap-3 rounded-full border border-deep-burgundy/10 bg-white/60 p-1.5 pr-5 shadow-sm">
      <div className="flex -space-x-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-cosmic-cream bg-dusty-rose font-serif text-xs font-semibold text-cosmic-cream">
          {initials(user.displayName)}
        </span>
        {partner ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-cosmic-cream bg-deep-burgundy font-serif text-xs font-semibold text-cosmic-cream">
            {initials(partner.displayName)}
          </span>
        ) : null}
      </div>
      <div className="leading-tight">
        <p className="font-sans text-[10px] uppercase tracking-[0.16em] text-dusty-rose">
          Tersambung dengan
        </p>
        <p className="font-serif text-base text-deep-burgundy">
          {partner?.displayName ?? "menunggu pasangan"}
        </p>
      </div>
    </div>
  );
}

export function HomeView() {
  const { session } = useAuth();
  // Jam dibaca dari "store" waktu setelah mount agar sapaan akurat.
  const hour = useSyncExternalStore(
    () => () => {},
    () => new Date().getHours(),
    () => 12,
  );

  // Ringkasan Home dimuat asinkron dari Supabase (pesan) + localStorage
  // (kenangan, sampai migrasinya).
  const [overview, setOverview] = useState<HomeOverview | null>(null);

  const relationshipId = session?.relationship?.id;

  useEffect(() => {
    if (!relationshipId) return;
    let cancelled = false;
    void getHomeOverview(relationshipId).then((data) => {
      if (!cancelled) setOverview(data);
    });
    return () => {
      cancelled = true;
    };
  }, [relationshipId]);

  if (!session || !session.membership || !session.relationship) {
    return null;
  }

  const relationship = session.relationship;
  if (!overview) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-sans text-sm text-midnight-ink/60">
          Menyusun semesta kecil kita…
        </p>
      </div>
    );
  }
  const daysTogether = daysBetween(relationship.startDate);
  const greeting = greetingFor(hour);
  const partner = session.partner;
  const partnerName = partner?.displayName ?? "pasanganmu";
  const sender =
    partner && overview.latestMessage?.senderId === partner.id
      ? partner
      : session.user;

  return (
    <div className="relative flex flex-col gap-10 overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-blush-pink/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-72 h-64 w-64 rounded-full bg-stardust-gold/15 blur-3xl"
      />

      <section className="relative flex flex-col items-start justify-between gap-6 pt-2 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/60 px-3 py-1 font-sans text-[10px] uppercase tracking-[0.18em] text-dusty-rose">
            <FourPointStar size={11} className="text-stardust-gold" />
            Ruang kita · orbit hari ke-{daysTogether.toLocaleString("id-ID")}
          </span>

          <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] tracking-tight text-deep-burgundy sm:text-5xl">
            {greeting},{" "}
            <span className="whitespace-nowrap">
              {session.user.displayName}
              {partner ? ` & ${partner.displayName}` : ""}
            </span>
          </h1>

          <p className="mt-3 max-w-xl font-hand text-xl leading-relaxed text-dusty-rose sm:text-2xl">
            Semesta kecil kita sudah mengembang selama{" "}
            {daysTogether.toLocaleString("id-ID")} hari—penuh tawa kecil, teh
            hangat, dan bintang yang kita namai sendiri.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/love-map"
              className="inline-flex items-center gap-2 rounded-full bg-dusty-rose px-5 py-2.5 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
            >
              <Icon name="map" size={16} />
              Buka Love Map
            </Link>
            <Link
              href="/messages"
              className="inline-flex items-center gap-2 rounded-full border border-deep-burgundy/15 bg-white/60 px-5 py-2.5 font-sans text-sm text-deep-burgundy transition hover:border-dusty-rose/40"
            >
              <Icon name="mail" size={16} className="text-dusty-rose" />
              Baca pesan
            </Link>
          </div>
        </div>

        <CoupleBadge user={session.user} partner={partner} />
      </section>

      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <JourneyPanel
            relationship={relationship}
            daysTogether={daysTogether}
            memoryCount={overview.memoryCount}
            messageCount={overview.messageCount}
          />
        </div>
        <div className="lg:col-span-5">
          <AnniversaryPanel relationship={relationship} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeading
          eyebrow="Dari Ruang Kenangan"
          title="Momen Terbaru"
          icon={<Icon name="camera" size={12} />}
          action={
            <Link
              href="/love-map"
              className="group inline-flex items-center gap-1.5 self-start font-sans text-sm font-medium text-dusty-rose transition hover:text-deep-burgundy sm:self-auto"
            >
              Semua kenangan
              <Icon
                name="arrow-right"
                size={15}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          }
        />

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MemoryPanel memory={overview.latestMemory} />
          </div>
          <div className="lg:col-span-5">
            <MessagePanel message={overview.latestMessage} sender={sender} />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeading
          eyebrow="Konstelasi Kita"
          title="Pintu-pintu Semesta"
          hint="Lima ruang yang saling terhubung di orbit kita."
          icon={<Icon name="sparkles" size={12} />}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <PortalCard
            href="/love-map"
            title="Love Map"
            description="Peta kenangan dan tempat yang kita simpan bersama."
            cta="Jelajahi peta"
            badge={`${overview.memoryCount} kenangan`}
            icon="map"
          />
          <PortalCard
            href="/date-randomizer"
            title="Date Randomizer"
            description="Putar roda ide untuk kencan malam ini."
            cta="Putar roda"
            badge="Ide harian"
            icon="dice"
          />
          <PortalCard
            href="/mini-games"
            title="Mini Games"
            description="Kuis “How Well Do You Know Us?” untuk berdua."
            cta="Main kuis"
            badge="Siap main"
            icon="game"
          />
          <PortalCard
            href="/messages"
            title="Our Messages"
            description="Pesan-pesan kecil yang kita simpan untuk satu sama lain."
            cta="Buka pesan"
            badge={`${overview.messageCount} pesan`}
            icon="message"
          />
          {/* AR Couple disembunyikan sementara — masih tahap riset.
          <PortalCard
            href="/ar"
            title="AR Couple"
            description="Kenangan 3D lewat kartu fisik dan kamera."
            cta="Mulai AR"
            badge="3D & AR"
            icon="ar"
          />
          */}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeading
          eyebrow="Undian Langit"
          title="Ide Kencan Hari Ini"
          hint={`Dipilih untuk ${session.user.displayName} & ${partnerName}.`}
          icon={<Icon name="moon" size={12} />}
        />
        <DateIdeaPanel idea={overview.dateIdeaOfTheDay} />
      </section>
    </div>
  );
}
