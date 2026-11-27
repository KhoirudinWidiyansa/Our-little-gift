"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Logo } from "@/components/brand/Logo";
import { FourPointStar, OrbitBackdrop } from "@/components/home/SectionHeading";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import { AuthError } from "@/services/auth";
import {
  acceptInvitation,
  createInvitation,
  getActiveInvitation,
} from "@/services/invitation";
import { createRelationship } from "@/services/relationship";
import type { Invitation } from "@/types";

const MAX_MEMBERS = 2;

/**
 * Halaman pairing (US-ACC-02): anggota pertama membuat ruang hubungan &
 * undangan privat, pasangan menerima lewat kode/tautan sampai dua anggota.
 */
export function PairingView() {
  const { session, isLoading } = useAuth();
  const router = useRouter();

  // Kode dari tautan undangan (?code=XXXX) diisi otomatis di sisi klien.
  const [codeInput, setCodeInput] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (new URLSearchParams(window.location.search).get("code") ?? ""),
  );
  const [createdInvitation, setCreatedInvitation] = useState<Invitation | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  // Membuat ruang baru (anggota pertama) sebelum mengundang pasangan.
  const [relName, setRelName] = useState("");
  const [relStartDate, setRelStartDate] = useState("");
  const [isCreatingRel, setIsCreatingRel] = useState(false);

  const membership = session?.membership ?? null;
  // Anggota diambil dari sesi: profil sendiri + pasangan bila sudah terhubung.
  const members = session
    ? [session.user, ...(session.partner ? [session.partner] : [])]
    : [];
  const isFull = membership ? members.length >= MAX_MEMBERS : false;

  // Undangan aktif dibaca asinkron dari DB.
  const [activeInvitation, setActiveInvitation] = useState<Invitation | null>(
    null,
  );

  useEffect(() => {
    if (isLoading || !session) {
      if (!isLoading && !session) router.replace("/login");
      return;
    }
    // Pairing selesai: relationship penuh, kembali ke Home.
    if (session.membership && members.length >= MAX_MEMBERS) {
      router.replace("/");
    }
  }, [isLoading, session, members.length, router]);

  useEffect(() => {
    if (!membership || isFull) return;
    let cancelled = false;
    void getActiveInvitation(membership.relationshipId).then((invitation) => {
      if (!cancelled) setActiveInvitation(invitation);
    });
    return () => {
      cancelled = true;
    };
  }, [membership, isFull]);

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

  async function handleCreateInvitation() {
    if (!membership) return;
    setError(null);
    setIsCreating(true);
    try {
      setCreatedInvitation(await createInvitation(membership.relationshipId));
    } catch (caught) {
      setError(
        caught instanceof AuthError
          ? caught.message
          : "Tidak dapat membuat undangan saat ini.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleAccept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await acceptInvitation(codeInput);
      // Sesi reaktif: effect di atas akan mengarahkan ke Home.
    } catch (caught) {
      setError(
        caught instanceof AuthError
          ? caught.message
          : "Tidak dapat menerima undangan saat ini.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCreateRelationship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsCreatingRel(true);
    try {
      await createRelationship({ name: relName, startDate: relStartDate });
      // Sesi reaktif: effect akan menampilkan bagian undangan.
    } catch (caught) {
      setError(
        caught instanceof AuthError
          ? caught.message
          : "Tidak dapat membuat ruang hubungan saat ini.",
      );
    } finally {
      setIsCreatingRel(false);
    }
  }

  async function handleCopyLink(invitationCode: string) {
    const link = `${window.location.origin}/pairing?code=${invitationCode}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Tidak dapat menyalin. Salin manual: " + link);
    }
  }


  const invitation = createdInvitation ?? activeInvitation;
  const inviteLink = invitation
    ? `${typeof window === "undefined" ? "" : window.location.origin}/pairing?code=${invitation.code}`
    : null;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-blush-pink/40 blur-3xl"
      />

      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-5 font-serif text-3xl font-semibold text-deep-burgundy">
            Hubungkan pasangan
          </h1>
          <p className="mt-2 font-sans text-sm leading-relaxed text-midnight-ink/70">
            Ruang hubungan hanya untuk dua orang. Bagikan satu undangan privat
            agar kalian berbagi semesta yang sama.
          </p>
        </div>

        {!membership ? (
          <div className="space-y-6">
          <form
            onSubmit={handleAccept}
            className="rounded-[2rem] border border-deep-burgundy/10 bg-white/70 p-6 shadow-[0_20px_45px_-30px_rgba(84,45,69,0.4)] sm:p-7"
            noValidate
          >
            <p className="flex items-center gap-2 font-sans text-[10px] uppercase tracking-[0.2em] text-dusty-rose">
              <FourPointStar size={11} className="text-stardust-gold" />
              Belum terhubung
            </p>
            <p className="mt-3 font-sans text-sm text-midnight-ink/70">
              Masukkan kode dari undangan pasanganmu untuk bergabung ke ruang
              hubungannya.
            </p>

            <label
              htmlFor="code"
              className="mt-5 block font-sans text-sm font-medium text-deep-burgundy"
            >
              Kode undangan
            </label>
            <input
              id="code"
              name="code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              value={codeInput}
              onChange={(event) => setCodeInput(event.target.value.toUpperCase())}
              placeholder="8 karakter"
              className="mt-2 w-full rounded-xl border border-deep-burgundy/20 bg-white/80 px-4 py-3 text-center font-hand text-2xl tracking-[0.3em] text-deep-burgundy outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
            />

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-dusty-rose/40 bg-blush-pink/40 px-3 py-2 font-sans text-sm text-deep-burgundy"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting || codeInput.trim().length === 0}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-dusty-rose px-4 py-3 font-sans font-medium text-cosmic-cream transition hover:bg-deep-burgundy disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="heart" size={16} />
              {isSubmitting ? "Menghubungkan…" : "Gabung ke ruang hubungan"}
            </button>
          </form>

          <div className="mt-6 rounded-[2rem] border border-deep-burgundy/10 bg-white/70 p-6 shadow-[0_20px_45px_-30px_rgba(84,45,69,0.4)] sm:p-7">
            <p className="font-sans text-sm font-medium text-deep-burgundy">
              Belum ada ruang hubungan?
            </p>
            <p className="mt-1 font-sans text-xs text-midnight-ink/60">
              Buat ruang baru untuk kalian berdua, lalu undang pasanganmu.
            </p>
            <form onSubmit={handleCreateRelationship} className="mt-4 space-y-3">
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={relName}
                onChange={(event) => setRelName(event.target.value)}
                placeholder="Nama ruang hubungan"
                className="w-full rounded-xl border border-deep-burgundy/20 bg-white/80 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
              />
              <input
                type="date"
                required
                value={relStartDate}
                onChange={(event) => setRelStartDate(event.target.value)}
                className="w-full rounded-xl border border-deep-burgundy/20 bg-white/80 px-4 py-3 font-sans text-midnight-ink outline-none transition focus:border-dusty-rose focus:ring-2 focus:ring-dusty-rose/30"
              />
              <button
                type="submit"
                disabled={isCreatingRel || relName.trim().length < 2 || !relStartDate}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-deep-burgundy/15 px-4 py-3 font-sans text-sm font-medium text-deep-burgundy transition hover:border-dusty-rose/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Icon name="home" size={16} />
                {isCreatingRel ? "Membuat ruang…" : "Buat ruang hubungan baru"}
              </button>
            </form>
          </div>
          </div>
        ) : (
          <section className="relative overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-white/70 p-6 shadow-[0_20px_45px_-30px_rgba(84,45,69,0.4)] sm:p-7">
            <OrbitBackdrop className="-right-16 -top-16 h-52 w-52 text-deep-burgundy/10" />

            <p className="flex items-center gap-2 font-sans text-[10px] uppercase tracking-[0.2em] text-dusty-rose">
              <FourPointStar size={11} className="text-stardust-gold" />
              Ruang hubunganmu
            </p>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex -space-x-2">
                {members.map((member, index) => (
                  <span
                    key={member.id}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-cosmic-cream font-serif text-xs font-semibold text-cosmic-cream ${
                      index % 2 === 0 ? "bg-dusty-rose" : "bg-deep-burgundy"
                    }`}
                  >
                    {member.displayName.slice(0, 1).toUpperCase()}
                  </span>
                ))}
                {Array.from({ length: MAX_MEMBERS - members.length }).map(
                  (_, index) => (
                    <span
                      key={`empty-${index}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-dusty-rose/40 font-sans text-xs text-dusty-rose/60"
                    >
                      ?
                    </span>
                  ),
                )}
              </div>
              <div className="leading-tight">
                <p className="font-serif text-lg text-deep-burgundy">
                  {members.length} dari {MAX_MEMBERS} anggota
                </p>
                <p className="font-sans text-xs text-midnight-ink/60">
                  {isFull
                    ? "Ruang penuh — undangan otomatis ditutup."
                    : "Menunggu satu orang lagi."}
                </p>
              </div>
            </div>

            {!isFull ? (
              <div className="mt-5 border-t border-deep-burgundy/10 pt-5">
                {invitation ? (
                  <div className="flex flex-col gap-3">
                    <p className="font-sans text-sm text-midnight-ink/70">
                      Berikan kode ini ke pasanganmu:
                    </p>
                    <p className="rounded-xl border border-dashed border-dusty-rose/40 bg-blush-pink/25 px-4 py-3 text-center font-hand text-3xl tracking-[0.3em] text-deep-burgundy">
                      {invitation.code}
                    </p>
                    {inviteLink ? (
                      <p className="break-all rounded-xl bg-cosmic-cream/80 px-3 py-2 font-sans text-xs text-midnight-ink/60">
                        {inviteLink}
                      </p>
                    ) : null}
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => invitation && handleCopyLink(invitation.code)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-full bg-dusty-rose px-4 py-2.5 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
                      >
                        <Icon name="send" size={15} />
                        {copied ? "Tautan tersalin ✓" : "Salin tautan undangan"}
                      </button>
                      <Link
                        href="/"
                        className="flex items-center justify-center gap-2 rounded-full border border-deep-burgundy/15 px-4 py-2.5 font-sans text-sm text-deep-burgundy transition hover:border-dusty-rose/40"
                      >
                        <Icon name="home" size={15} />
                        Ke Home
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <p className="font-sans text-sm text-midnight-ink/70">
                      Buat satu undangan privat untuk menghubungkan pasanganmu.
                    </p>
                    <button
                      type="button"
                      onClick={handleCreateInvitation}
                      disabled={isCreating}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-dusty-rose px-4 py-3 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Icon name="heart" size={16} />
                      {isCreating ? "Menyiapkan…" : "Buat undangan privat"}
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-dusty-rose/40 bg-blush-pink/40 px-3 py-2 font-sans text-sm text-deep-burgundy"
              >
                {error}
              </p>
            ) : null}
          </section>
        )}

        <p className="mt-6 text-center font-sans text-xs leading-relaxed text-midnight-ink/50">
          Undangan hanya bisa dipakai sekali oleh satu orang dan ditutup
          otomatis saat ruang penuh.
        </p>
      </div>
    </div>
  );
}
