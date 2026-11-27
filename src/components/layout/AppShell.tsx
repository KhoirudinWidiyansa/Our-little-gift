"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import { daysBetween, formatDateID } from "@/lib/date";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: IconName;
}

const navItems: NavItem[] = [
  { href: "/", label: "Home", shortLabel: "Home", icon: "home" },
  { href: "/love-map", label: "Love Map", shortLabel: "Love Map", icon: "map" },
  {
    href: "/date-randomizer",
    label: "Date Randomizer",
    shortLabel: "Date",
    icon: "dice",
  },
  {
    href: "/messages",
    label: "Our Messages",
    shortLabel: "Messages",
    icon: "message",
  },
  {
    href: "/reflections",
    label: "Reflections",
    shortLabel: "Reflect",
    icon: "book",
  },
  {
    href: "/songs",
    label: "Lagu Kita",
    shortLabel: "Lagu",
    icon: "music",
  },
  {
    href: "/mini-games",
    label: "Mini Games",
    shortLabel: "Games",
    icon: "game",
  },
  { href: "/qr", label: "QR Code", shortLabel: "QR", icon: "qr" },
  // AR Couple disembunyikan sementara — masih tahap riset.
  // { href: "/ar", label: "AR Couple", shortLabel: "AR", icon: "ar" },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Shell halaman privat: navigasi utama, identitas pasangan, dan guard sesi
 * (US-ACC-01). Semua halaman di dalam grup (app) memakai shell ini.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { session, isLoading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    // Belum menjadi anggota: arahkan ke halaman pairing (US-ACC-02).
    if (!session.membership) {
      router.replace("/pairing");
    }
  }, [isLoading, session, router]);

  const daysTogether = useMemo(
    () =>
      session?.relationship ? daysBetween(session.relationship.startDate) : 0,
    [session],
  );

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-sans text-sm text-midnight-ink/60">
          Memuat ruang hubungan…
        </p>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  const relationship = session.relationship;
  if (!relationship) {
    return null;
  }

  // Anggota dari sesi DB (profil sendiri + pasangan) — bukan mock localStorage.
  const members = session ? [session.user, ...(session.partner ? [session.partner] : [])] : [];
  const canInvite = members.length < 2;

  function handleSignOut() {
    signOut();
    router.replace("/login");
  }

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-deep-burgundy/10 bg-cosmic-cream/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <Logo compact />
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-serif text-base font-semibold text-deep-burgundy">
                {relationship.name}
              </span>
              <span className="hidden truncate font-sans text-[10px] uppercase tracking-[0.16em] text-dusty-rose sm:block">
                {session.user.displayName}
                {session.partner ? ` & ${session.partner.displayName}` : ""} ·
                hari ke-{daysTogether.toLocaleString("id-ID")}
              </span>
            </div>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 rounded-full border border-deep-burgundy/10 bg-white/50 p-1 lg:flex"
          >
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full px-3.5 py-1.5 font-sans text-sm transition ${
                    active
                      ? "bg-dusty-rose text-cosmic-cream shadow-sm"
                      : "text-deep-burgundy/80 hover:bg-blush-pink/40 hover:text-deep-burgundy"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((open) => !open)}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-deep-burgundy/15 bg-white/60 py-1 pl-1 pr-2.5 transition hover:border-dusty-rose/50"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-dusty-rose font-serif text-sm font-semibold text-cosmic-cream">
                  {initials(session.user.displayName)}
                </span>
                <span className="hidden max-w-24 truncate font-sans text-sm text-deep-burgundy sm:block">
                  {session.user.displayName}
                </span>
                <Icon
                  name="arrow-right"
                  size={14}
                  className={`text-dusty-rose transition-transform ${
                    isUserMenuOpen ? "rotate-90" : ""
                  }`}
                />
              </button>

              {isUserMenuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-deep-burgundy/10 bg-white/90 p-2 shadow-lg backdrop-blur"
                >
                  <div className="px-3 py-2">
                    <p className="font-sans text-xs uppercase tracking-[0.16em] text-dusty-rose">
                      Masuk sebagai
                    </p>
                    <p className="mt-1 truncate font-serif text-base text-deep-burgundy">
                      {session.user.displayName}
                    </p>
                    <p className="truncate font-sans text-xs text-midnight-ink/60">
                      {session.user.email}
                    </p>
                  </div>
                  <div className="my-1 h-px bg-deep-burgundy/10" />
                  <p className="px-3 py-1.5 font-sans text-xs text-midnight-ink/60">
                    Bersama sejak{" "}
                    {formatDateID(new Date(relationship.startDate))}
                  </p>
                  <Link
                    href="/reflections"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-sans text-sm text-deep-burgundy transition hover:bg-blush-pink/40"
                  >
                    <Icon name="book" size={16} />
                    Refleksi Kita
                  </Link>
                  <Link
                    href="/songs"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-sans text-sm text-deep-burgundy transition hover:bg-blush-pink/40"
                  >
                    <Icon name="music" size={16} />
                    Lagu Kita
                  </Link>
                  <Link
                    href="/qr"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-sans text-sm text-deep-burgundy transition hover:bg-blush-pink/40"
                  >
                    <Icon name="qr" size={16} />
                    Kartu QR Fisik
                  </Link>
                  {canInvite ? (
                    <Link
                      href="/pairing"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-sans text-sm text-deep-burgundy transition hover:bg-blush-pink/40"
                    >
                      <Icon name="heart" size={16} />
                      Undangan pasangan
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-sans text-sm text-deep-burgundy transition hover:bg-blush-pink/40"
                  >
                    <Icon name="logout" size={16} />
                    Keluar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-2 pb-2 lg:hidden">
          <nav
            aria-label="Navigasi utama (seluler)"
            className="flex items-center gap-1.5 overflow-x-auto px-2 pb-1"
          >
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-sans text-xs transition ${
                    active
                      ? "bg-dusty-rose text-cosmic-cream"
                      : "bg-white/50 text-deep-burgundy/80"
                  }`}
                >
                  <Icon name={item.icon} size={14} />
                  {item.shortLabel}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        {children}
      </main>

      <footer className="border-t border-deep-burgundy/10 bg-blush-pink/25">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center sm:px-6 md:flex-row md:text-left lg:px-10">
          <div>
            <p className="font-serif text-base text-deep-burgundy">
              Ditulis di Langit
            </p>
            <p className="font-hand text-lg text-dusty-rose">
              &ldquo;Setiap momen kecil menjadi universe kita.&rdquo;
            </p>
          </div>
          <p className="font-sans text-xs text-midnight-ink/60">
            Ruang privat {relationship.name} · hari ke-
            {daysTogether.toLocaleString("id-ID")}
          </p>
        </div>
      </footer>
    </div>
  );
}
